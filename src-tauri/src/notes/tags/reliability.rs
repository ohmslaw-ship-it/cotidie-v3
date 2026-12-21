use super::super::super::{settings, storage};
use super::*;
use recovery::Action;
use serde_json::json;
use std::{
    path::PathBuf,
    process::Command,
    time::{Duration, Instant},
};

struct Scratch(PathBuf);
mod packaging;

fn memory() -> (usize, usize) {
    use windows_sys::Win32::System::{
        ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS},
        Threading::GetCurrentProcess,
    };
    let mut counters = PROCESS_MEMORY_COUNTERS::default();
    unsafe {
        assert_ne!(
            GetProcessMemoryInfo(
                GetCurrentProcess(),
                &mut counters,
                size_of::<PROCESS_MEMORY_COUNTERS>() as u32
            ),
            0
        );
    }
    (
        counters.WorkingSetSize >> 20,
        counters.PeakWorkingSetSize >> 20,
    )
}

#[test]
#[ignore = "large disposable on-disk DPAPI benchmark"]
fn encrypted_library() {
    let path = Scratch::new();
    let mut previous = 0;
    for count in [1000, 5000, 10000, 25000, 50000] {
        let mut db = path.open();
        let tx = db.transaction().unwrap();
        let mut catalog = Catalog::load(&tx, None).unwrap();
        if previous == 0 {
            for i in 1..=40 {
                catalog.tags.push(Tag {
                    id: format!("10000000-0000-0000-0000-{i:012}"),
                    name: format!("Topic {i}"),
                    color: "sage".into(),
                    description: String::new(),
                    created: 1,
                    modified: 1,
                    deleted: false,
                    documents: vec![],
                });
            }
        }
        for i in previous + 1..=count {
            let (mut n, doc) = sample(i, i.is_multiple_of(20));
            n.status = if i.is_multiple_of(17) {
                Status::Trash
            } else if i.is_multiple_of(11) {
                Status::Archived
            } else {
                Status::Active
            };
            catalog.tags[i % 40].documents.push(n.id.clone());
            save(&tx, n, doc).unwrap();
        }
        catalog.store(&tx).unwrap();
        tx.commit().unwrap();
        drop(db);
        drop(catalog);
        previous = count;
        let start = Instant::now();
        let mut db = path.open();
        let notes = list(&db).unwrap();
        let summaries = start.elapsed();
        let start = Instant::now();
        let mut catalog = Catalog::load(&db, None).unwrap();
        catalog.check().unwrap();
        let catalog_read = start.elapsed();
        let start = Instant::now();
        let mut files = 0;
        for n in notes.iter().filter(|n| n.status != Status::Trash) {
            files += search::filenames(&read(&db, &n.id, n.revision).unwrap())
                .unwrap()
                .len();
        }
        let names = start.elapsed();
        let start = Instant::now();
        catalog.tags[0].description = "Updated".into();
        catalog.store(&db).unwrap();
        let catalog_write = start.elapsed();
        let mut opens = vec![];
        let mut saves = vec![];
        for n in notes.iter().filter(|n| n.status == Status::Active).take(40) {
            let start = Instant::now();
            let doc = read(&db, &n.id, n.revision).unwrap();
            opens.push(start.elapsed());
            let start = Instant::now();
            write(&mut db, n.clone(), doc, None).unwrap();
            saves.push(start.elapsed());
        }
        opens.sort();
        saves.sort();
        println!("{count} {} bytes summaries {summaries:?} catalog read {catalog_read:?} write {catalog_write:?} files {files} {names:?} open p50/p95 {:?}/{:?} save {:?}/{:?} current/peak MiB {:?}",path.0.metadata().unwrap().len(),opens[19],opens[37],saves[19],saves[37],memory());
        check(&db);
    }
}

impl Scratch {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!(
            "cotidie-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir(&path).unwrap();
        let scratch = Self(path.join("test.sqlite3"));
        storage::initialize(&scratch.0).unwrap();
        scratch
    }
    fn open(&self) -> Connection {
        Connection::open(&self.0).unwrap()
    }
}
impl Drop for Scratch {
    fn drop(&mut self) {
        // A killed writer can leave an uncommitted, non-hot rollback journal.
        let _ = std::fs::remove_file(self.0.with_extension("sqlite3-journal"));
        let _ = std::fs::remove_file(self.0.with_extension("ready"));
        let _ = std::fs::remove_file(&self.0);
        let _ = std::fs::remove_dir(self.0.parent().unwrap());
    }
}

fn sample(i: usize, media: bool) -> (Summary, Value) {
    let text = format!(
        "{} {i}",
        "Café 東京 — A quiet morning. ".repeat(if i.is_multiple_of(101) {
            500
        } else if i.is_multiple_of(3) {
            32
        } else {
            3
        })
    );
    let mut doc = json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":text}]}]});
    if media {
        doc["content"].as_array_mut().unwrap().push(json!({"type":"media","attrs":{"name":"example.txt","src":"data:application/octet-stream;base64,QQ=="}}));
    }
    let mut n:Summary=serde_json::from_value(json!({"id":format!("{i:08}-0000-0000-0000-000000000001"),"status":"active","created":1,"modified":2,"revision":0,"title":"Example","text":text,"tags":[],"favorite":i.is_multiple_of(7),"notebook":"Study","folder":"Reading"})).unwrap();
    if i.is_multiple_of(3) {
        n.journal = Some(Journal {
            date: "2024-02-29".into(),
            prompt: None,
            dismissed: false,
        });
        n.folder.clear();
        n.notebook.clear();
    }
    (n, doc)
}

fn check(db: &Connection) {
    assert_eq!(
        db.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))
            .unwrap(),
        "ok"
    );
    assert!(!db
        .prepare("PRAGMA foreign_key_check")
        .unwrap()
        .exists([])
        .unwrap());
    let catalog = Catalog::load(db, None).unwrap();
    catalog.check().unwrap();
    let ids: HashSet<_> = list(db).unwrap().into_iter().map(|n| n.id).collect();
    assert!(catalog
        .tags
        .iter()
        .flat_map(|t| &t.documents)
        .all(|id| ids.contains(id)));
}

#[test]
fn storage_errors_keep_the_original_readable() {
    let path = Scratch::new();
    let mut db = path.open();
    let (mut n, doc) = sample(1, true);
    n.revision = write(&mut db, n.clone(), doc.clone(), None).unwrap().0;
    let lock = path.open();
    lock.execute_batch("BEGIN IMMEDIATE").unwrap();
    db.busy_timeout(Duration::ZERO).unwrap();
    assert_eq!(
        write(&mut db, n.clone(), doc.clone(), None).err(),
        Some("Storage busy.")
    );
    lock.execute_batch("ROLLBACK").unwrap();
    let mut ro =
        Connection::open_with_flags(&path.0, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    assert_eq!(
        write(&mut ro, n.clone(), doc.clone(), None).err(),
        Some("Storage read-only.")
    );
    let pages: u32 = db
        .pragma_query_value(None, "page_count", |r| r.get(0))
        .unwrap();
    db.pragma_update(None, "max_page_count", pages).unwrap();
    n.text = "a".repeat(512_000);
    assert_eq!(
        write(&mut db, n.clone(), doc.clone(), None).err(),
        Some("Storage full.")
    );
    assert_eq!(read(&db, &n.id, 1).unwrap(), doc);
    check(&db);
    db.execute("UPDATE documents SET document=x'0123'", [])
        .unwrap();
    assert!(read(&db, &n.id, 1).is_err());
    db.execute("UPDATE personalization SET revision=1,payload=NULL", [])
        .unwrap();
    assert!(settings::read(&db).is_err());
    db.execute("UPDATE tag_catalog SET payload=x'00'", [])
        .unwrap();
    assert!(Catalog::load(&db, None).is_err());
}

fn pause(path: &std::path::Path) -> ! {
    std::fs::write(path.with_extension("ready"), b"ready").unwrap();
    std::thread::sleep(Duration::from_secs(30));
    std::process::exit(3)
}

fn writer(path: PathBuf, stage: &str) {
    let mut db = Connection::open(&path).unwrap();
    // Force dirty-page spill so rollback must also handle a real hot journal.
    db.execute_batch("PRAGMA cache_size=2").unwrap();
    let mut n = list(&db).unwrap().pop().unwrap();
    let catalog = Catalog::load(&db, None).unwrap();
    let doc = read(&db, &n.id, n.revision).unwrap();
    if stage != "after" {
        let marker = path.clone();
        db.commit_hook(Some(move || -> bool { pause(&marker) }))
            .unwrap();
    }
    match stage {
        "archive" | "trash" | "purge" => {
            let action = match stage {
                "archive" => Action::Archive,
                "trash" => Action::Trash,
                _ => Action::Purge,
            };
            recovery::apply(&mut db, catalog.version, vec![(n.id, n.revision)], action).unwrap();
        }
        "settings" => {
            settings::store(&mut db, 0, &json!({"scale":115}), Some(0)).unwrap();
        }
        "catalog" => {
            n.tags.push("New".into());
            write(
                &mut db,
                n,
                doc,
                Some(EditorTags {
                    version: catalog.version,
                    additions: vec![(tests::B.into(), "New".into())],
                }),
            )
            .unwrap();
        }
        "index" => {
            let tx = db.transaction().unwrap();
            search::filenames(&read(&tx, &n.id, n.revision).unwrap()).unwrap();
            pause(&path)
        }
        "before" => pause(&path),
        _ => {
            let mut next = doc;
            if stage == "remove" {
                next = sample(1, false).1
            }
            if stage == "insert" {
                next = sample(1, true).1
            }
            if stage == "body" {
                n.text = "replacement".repeat(50_000);
                next["content"][0]["content"][0]["text"] = json!(n.text);
            }
            n.title = "changed".into();
            write(&mut db, n, next, None).unwrap();
        }
    }
    pause(&path)
}

#[test]
#[ignore = "spawns and terminates disposable writer processes"]
fn interrupted() {
    const CHILD: &str = "COTIDIE_TEST_CHILD";
    if let Ok(stage) = std::env::var(CHILD) {
        let path = std::env::current_dir().unwrap().join("test.sqlite3");
        assert!(path
            .parent()
            .unwrap()
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with("cotidie-test-"));
        writer(path, &stage);
        return;
    }
    for stage in [
        "before", "body", "metadata", "insert", "remove", "catalog", "archive", "trash", "purge",
        "settings", "index", "after",
    ] {
        let path = Scratch::new();
        let mut db = path.open();
        let (mut n, doc) = sample(1, stage != "insert");
        n.tags.push("Initial".into());
        write(
            &mut db,
            n.clone(),
            doc.clone(),
            Some(EditorTags {
                version: 1,
                additions: vec![(tests::A.into(), "Initial".into())],
            }),
        )
        .unwrap();
        if stage == "purge" {
            recovery::apply(&mut db, 2, vec![(n.id.clone(), 1)], Action::Trash).unwrap();
        }
        drop(db);
        let before = std::fs::read(&path.0).unwrap();
        let marker = path.0.with_extension("ready");
        let mut child = Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                &format!(
                    "{}::interrupted",
                    module_path!().split_once("::").unwrap().1
                ),
                "--ignored",
            ])
            .env(CHILD, stage)
            .current_dir(path.0.parent().unwrap())
            .stdout(std::process::Stdio::null())
            .spawn()
            .unwrap();
        let start = Instant::now();
        while !marker.exists() {
            assert!(
                child.try_wait().unwrap().is_none(),
                "child failed at {stage}"
            );
            if start.elapsed() > Duration::from_secs(12) {
                child.kill().unwrap();
                child.wait().unwrap();
                panic!("timeout at {stage}");
            }
            std::thread::sleep(Duration::from_millis(5));
        }
        child.kill().unwrap();
        child.wait().unwrap();
        std::fs::remove_file(marker).unwrap();
        storage::initialize(&path.0).unwrap();
        let db = path.open();
        check(&db);
        assert!(settings::read(&db).unwrap().values.is_null());
        let saved = list(&db).unwrap().pop().unwrap();
        assert_eq!(saved.title == "changed", stage == "after");
        assert_eq!(saved.status == Status::Trash, stage == "purge");
        assert_eq!(read(&db, &saved.id, saved.revision).unwrap(), doc);
        assert_eq!(
            Catalog::load(&db, Some(2)).unwrap().tags[0].documents,
            [n.id]
        );
        if stage != "after" {
            assert!(
                std::fs::read(&path.0).unwrap() == before,
                "unexpected bytes after {stage}"
            );
        }
        println!("PASS {stage}");
    }
}
