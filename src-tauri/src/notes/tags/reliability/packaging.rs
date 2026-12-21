//! Synthetic data only. Never compiled into the desktop executable.
use super::super::super::super::instance;
use super::*;
use std::{fs, path::Path};

const DB: &str = "cotidie.sqlite3";
const THEME: &str = r#"{"mode":"fixed","fixed":"lunar-stillness","starts":[270,600,940,0],"smooth":false,"artwork":true}"#;

fn prefs() -> Value {
    json!({"name":"Installation check","searches":["morning"],"rememberSearch":true,
        "keys":{"note":"Ctrl+M","journal":"Ctrl+Shift+N","search":"Ctrl+K","settings":"Ctrl+,","save":"Ctrl+S","focus":"Ctrl+Shift+F","sidebar":"Ctrl+B","find":"Ctrl+F"},
        "reminder":true,"desktop":false,"at":"09:15","scale":105})
}

fn record(i: usize) -> (Summary, Value) {
    let (mut n, mut body) = sample(i, i == 1);
    if i == 1 {
        n.calendar_date = Some("2024-02-29".into());
        body["content"][0]["content"][0]["marks"] = json!([{"type":"bold"}]);
        body["content"].as_array_mut().unwrap().push(json!({"type":"media","attrs":{"name":"dot.png","src":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="}}));
    }
    n.status = match i {
        4 => Status::Archived,
        5 => Status::Trash,
        _ => Status::Active,
    };
    (n, body)
}

fn seed(path: &Path, count: usize) {
    storage::initialize(path).unwrap();
    let mut db = Connection::open(path).unwrap();
    let tx = db.transaction().unwrap();
    for i in 1..=count {
        let (n, body) = record(i);
        save(&tx, n, body).unwrap();
    }
    let mut catalog = Catalog::load(&tx, None).unwrap();
    for i in 1..=2 {
        catalog.tags.push(Tag {
            id: format!("20000000-0000-0000-0000-{i:012}"),
            name: format!("Topic {i}"),
            description: String::new(),
            color: "sage".into(),
            created: 1,
            modified: 1,
            deleted: i == 2,
            documents: vec![record(i).0.id],
        });
    }
    catalog.store(&tx).unwrap();
    tx.execute("INSERT INTO appearance_preferences VALUES(1,?)", [THEME])
        .unwrap();
    tx.commit().unwrap();
    settings::store(&mut db, 0, &prefs(), Some(4)).unwrap();
}

fn verify(db: &Connection, count: usize) {
    check(db);
    let notes = list(db).unwrap();
    assert_eq!(notes.len(), count);
    for note in notes {
        let i = note.id[..8].parse().unwrap();
        let (mut expected, body) = record(i);
        expected.revision = 1;
        assert!(serde_json::to_value(expected).unwrap() == serde_json::to_value(&note).unwrap());
        assert!(read(db, &note.id, 1).unwrap() == body);
    }
    let tags = Catalog::load(db, Some(2)).unwrap().tags;
    assert_eq!(tags.len(), 2);
    for (i, t) in tags.iter().enumerate() {
        assert_eq!(t.deleted, i == 1);
        assert_eq!(t.documents, [record(i + 1).0.id]);
        assert_eq!(t.name, format!("Topic {}", i + 1));
    }
    let actual = settings::read(db).unwrap().values;
    for (k, v) in prefs().as_object().unwrap() {
        assert!(actual[k] == *v);
    }
    assert!(db.query_row("SELECT settings=? AND week_start=4 AND days=0 AND user_version=8 FROM appearance_preferences, calendar_preferences, recovery_preferences, pragma_user_version",[THEME],|r| r.get::<_,bool>(0)).unwrap());
}

#[test]
#[ignore = "explicit isolated installer fixture"]
fn installer_fixture() {
    let suffix = std::env::var("COTIDIE_CHECK_SUFFIX").unwrap();
    assert!(suffix.len() >= 3 && suffix.chars().all(|c| c.is_ascii_alphanumeric()));
    let id = format!("local.cotidie.notescheck.pack{suffix}");
    let _owner = instance::acquire(&id).unwrap().expect("busy");
    let dir = dirs::data_local_dir().unwrap().join(id);
    let file = dir.join(DB);
    if std::env::var("COTIDIE_SEED").is_ok() {
        fs::create_dir(&dir).unwrap();
        seed(&file, 5000);
    }
    verify(
        &Connection::open_with_flags(file, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap(),
        5000,
    );
}

#[test]
fn identifier_rehearsal_with_live_wal_and_interruption() {
    let scratch = Scratch::new();
    let root = scratch.0.parent().unwrap();
    let old = format!("local.cotidie.check.old{}", std::process::id());
    let new = format!("local.cotidie.check.new{}", std::process::id());
    let src = root.join(&old);
    let dst = root.join(&new);
    let stage = root.join("pending");
    fs::create_dir(&src).unwrap();
    let path = src.join(DB);
    let guard = Connection::open(&path).unwrap();
    guard
        .execute_batch("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0")
        .unwrap();
    seed(&path, 257);
    guard
        .execute_batch("UPDATE recovery_preferences SET checked_at=12345")
        .unwrap();
    assert!(src.join("cotidie.sqlite3-wal").exists());
    let migrate = |interrupt: bool| -> std::result::Result<(), Box<dyn std::error::Error>> {
        let _first = instance::acquire(&old)?.ok_or("busy")?;
        let _second = instance::acquire(&new)?.ok_or("busy")?;
        if dst.try_exists()? {
            return Err("existing destination".into());
        }
        let mut lock =
            Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)?;
        lock.busy_timeout(Duration::ZERO)?;
        let _tx = lock.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
        let db = Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        verify(&db, 257);
        fs::create_dir(&stage)?;
        let copy = stage.join(DB);
        db.execute("VACUUM INTO ?", [copy.to_str().unwrap()])?;
        if interrupt {
            return Err("interrupted".into());
        }
        let staged = Connection::open_with_flags(copy, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        verify(&staged, 257);
        assert_eq!(
            staged.query_row("SELECT checked_at FROM recovery_preferences", [], |r| r
                .get::<_, i64>(0))?,
            12345
        );
        drop(staged);
        fs::rename(&stage, &dst)?;
        Ok(())
    };
    guard.execute_batch("BEGIN IMMEDIATE").unwrap();
    assert!(migrate(false).is_err());
    guard.execute_batch("ROLLBACK").unwrap();
    assert!(migrate(true).is_err());
    assert!(stage.join(DB).exists() && !dst.exists());
    assert!(migrate(false).is_err());
    fs::rename(&stage, root.join("interrupted")).unwrap();
    migrate(false).unwrap();
    assert!(migrate(false).is_err());
    verify(&guard, 257);
    drop(guard);
    verify(&Connection::open(dst.join(DB)).unwrap(), 257);
    for dir in [src, dst, root.join("interrupted")] {
        for name in [DB, "cotidie.sqlite3-wal", "cotidie.sqlite3-shm"] {
            let _ = fs::remove_file(dir.join(name));
        }
        fs::remove_dir(dir).unwrap();
    }
}
