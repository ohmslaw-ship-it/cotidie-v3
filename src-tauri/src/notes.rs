pub mod recovery;
pub mod search;
pub mod tags;
use super::protection::transform;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::Manager;

type Result<T> = std::result::Result<T, &'static str>;
const ERROR: &str = "Local writing storage unavailable.";
const CONFLICT: &str = "Note changed or unavailable. Reopen before editing.";
fn storage_error(error: rusqlite::Error) -> &'static str {
    use rusqlite::ErrorCode::*;
    match error.sqlite_error_code() {
        Some(DatabaseBusy | DatabaseLocked) => "Storage busy.",
        Some(DiskFull) => "Storage full.",
        Some(ReadOnly | PermissionDenied | CannotOpen) => "Storage read-only.",
        _ => ERROR,
    }
}
fn read_error(error: rusqlite::Error) -> &'static str {
    match error {
        rusqlite::Error::QueryReturnedNoRows => CONFLICT,
        _ => storage_error(error),
    }
}
#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Summary {
    id: String,
    revision: u32,
    title: String,
    text: String,
    tags: Vec<String>,
    favorite: bool,
    created: i64,
    modified: i64,
    status: Status,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    lifecycle: Option<recovery::Lifecycle>,
    notebook: String,
    folder: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    journal: Option<Journal>,
    #[serde(
        default,
        rename = "calendarDate",
        skip_serializing_if = "Option::is_none"
    )]
    calendar_date: Option<String>,
}
#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
struct Journal {
    date: String,
    prompt: Option<String>,
    dismissed: bool,
}

fn valid_date(date: &str) -> bool {
    if date.len() != 10
        || !date.is_ascii()
        || &date[4..5] != "-"
        || &date[7..8] != "-"
        || !date
            .bytes()
            .enumerate()
            .all(|(i, b)| matches!(i, 4 | 7) || b.is_ascii_digit())
    {
        return false;
    }
    let year = date[..4].parse::<u32>().unwrap_or_default();
    let month = date[5..7].parse::<u32>().unwrap_or_default();
    let day = date[8..].parse::<u32>().unwrap_or_default();
    let leap = year.is_multiple_of(4) && (!year.is_multiple_of(100) || year.is_multiple_of(400));
    let max = match month {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        1..=12 => 31,
        _ => 0,
    };
    year > 0 && day > 0 && day <= max
}

#[tauri::command]
pub async fn calendar_preferences(app: tauri::AppHandle) -> Result<(u8, String, u16)> {
    connect(app)?
        .query_row(
            "SELECT week_start,prompt_day,prompt_index FROM calendar_preferences",
            [],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .map_err(|_| ERROR)
}
#[tauri::command]
pub async fn set_daily_prompt(app: tauri::AppHandle, day: String, index: u16) -> Result<()> {
    if !valid_date(&day) {
        return Err(ERROR);
    }
    connect(app)?
        .execute(
            "UPDATE calendar_preferences SET prompt_day=?,prompt_index=?",
            params![day, index],
        )
        .map_err(|_| ERROR)?;
    Ok(())
}
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
enum Status {
    Active,
    Archived,
    Trash,
}

pub(super) fn valid_id(id: &str) -> bool {
    id.len() == 36
        && id.bytes().enumerate().all(|(i, b)| {
            if matches!(i, 8 | 13 | 18 | 23) {
                b == b'-'
            } else {
                b.is_ascii_hexdigit()
            }
        })
}
pub(super) fn connect(app: tauri::AppHandle) -> Result<Connection> {
    let path = app
        .path()
        .app_local_data_dir()
        .map_err(|_| ERROR)?
        .join("cotidie.sqlite3");
    Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)
        .map_err(storage_error)
}
fn list(db: &Connection) -> Result<Vec<Summary>> {
    let mut stmt = db
        .prepare("SELECT id,revision,summary FROM documents")
        .map_err(|_| ERROR)?;
    let rows = stmt
        .query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, u32>(1)?,
                r.get::<_, Vec<u8>>(2)?,
            ))
        })
        .map_err(|_| ERROR)?;
    // SQLite stays on the transaction owner. Only independent DPAPI calls
    // run concurrently, with bounded ciphertext and stable result ordering.
    let workers = std::thread::available_parallelism().map_or(1, |n| n.get().min(4));
    let mut notes = Vec::new();
    let mut batch = Vec::new();
    let mut size = 0;
    for row in rows {
        let row = row.map_err(storage_error)?;
        size += row.2.len();
        batch.push(row);
        if batch.len() == 256 || size >= 4 * 1024 * 1024 {
            unlock_batch(&batch, workers, &mut notes)?;
            batch.clear();
            size = 0;
        }
    }
    unlock_batch(&batch, workers, &mut notes)?;
    Ok(notes)
}

type SealedSummary = (String, u32, Vec<u8>);

fn unlock_batch(batch: &[SealedSummary], workers: usize, notes: &mut Vec<Summary>) -> Result<()> {
    let decode = |(id, revision, bytes): &SealedSummary| {
        let note: Summary = serde_json::from_slice(&transform(bytes, false)?).map_err(|_| ERROR)?;
        if &note.id != id || note.revision != *revision {
            return Err(ERROR);
        }
        Ok(note)
    };
    if workers == 1 || batch.len() < 64 {
        for item in batch {
            notes.push(decode(item)?);
        }
        return Ok(());
    }
    std::thread::scope(|scope| {
        let mut handles = Vec::new();
        for chunk in batch.chunks(batch.len().div_ceil(workers)) {
            handles.push(
                std::thread::Builder::new()
                    .spawn_scoped(scope, move || {
                        chunk.iter().map(decode).collect::<Result<Vec<_>>>()
                    })
                    .map_err(|_| ERROR)?,
            );
        }
        for handle in handles {
            notes.extend(handle.join().map_err(|_| ERROR)??);
        }
        Ok(())
    })
}
fn read(db: &Connection, id: &str, revision: u32) -> Result<Value> {
    if !valid_id(id) {
        return Err(ERROR);
    }
    let note = recovery::summary(db, id, revision)?;
    let bytes: Vec<u8> = db
        .query_row(
            "SELECT document FROM documents WHERE id=? AND revision=?",
            params![id, revision],
            |r| r.get(0),
        )
        .map_err(read_error)?;
    let (key, version, content): (String, u32, Value) =
        serde_json::from_slice(&transform(&bytes, false)?).map_err(|_| ERROR)?;
    if key != id || version != note.lifecycle.map_or(revision, |l| l.body_revision) {
        return Err(ERROR);
    }
    Ok(content)
}
fn save(db: &Connection, mut note: Summary, content: Value) -> Result<u32> {
    if !valid_id(&note.id)
        || note
            .calendar_date
            .as_ref()
            .is_some_and(|date| note.journal.is_some() || !valid_date(date))
        || note.journal.as_ref().is_some_and(|j| {
            !valid_date(&j.date)
                || j.prompt.as_ref().is_some_and(|p| p.len() > 2048)
                || !note.folder.is_empty()
                || !note.notebook.is_empty()
        })
        || note.title.len() > 2048
        || note.tags.len() > 100
        || note.tags.iter().any(|t| t.is_empty() || t.len() > 256)
        || note.notebook.len() > 512
        || note.folder.len() > 512
        || note.created <= 0
        || note.modified < note.created
        || content["type"] != "doc"
        || !content["content"].is_array()
    {
        return Err("Invalid note.");
    }
    note.lifecycle = None;
    let previous = note.revision;
    note.revision = previous.checked_add(1).ok_or(ERROR)?;
    let summary = serde_json::to_vec(&note).map_err(|_| ERROR)?;
    let document = serde_json::to_vec(&(&note.id, note.revision, content)).map_err(|_| ERROR)?;
    if summary.len() > 8 * 1024 * 1024 || document.len() > 24 * 1024 * 1024 {
        return Err("Note exceeds storage limit.");
    }
    let summary = transform(&summary, true)?;
    let document = transform(&document, true)?;
    // Each write is a single atomic statement. An update can never resurrect a missing row.
    let changed = if previous == 0 {
        db.execute(
            "INSERT INTO documents(id,revision,summary,document) VALUES (?,1,?,?)",
            params![note.id, summary, document],
        )
    } else {
        db.execute(
            "UPDATE documents SET revision=revision+1,summary=?,document=? WHERE id=? AND revision=?",
            params![summary, document, note.id, previous],
        )
    }
    .map_err(storage_error)?;
    if changed != 1 {
        return Err(CONFLICT);
    }
    Ok(note.revision)
}
#[tauri::command]
pub async fn read_note(app: tauri::AppHandle, id: String, revision: u32) -> Result<Value> {
    read(&connect(app)?, &id, revision)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn upgrade_encrypt_restart_conflict_and_recover() {
        let path = std::env::temp_dir().join(format!(
            "cotidie-{}-{}.sqlite3",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let db = Connection::open(&path).unwrap();
        db.execute_batch(include_str!("../migrations/001_metadata.sql"))
            .unwrap();
        db.execute_batch(
            "INSERT INTO schema_migrations(version) VALUES (1); PRAGMA user_version=1;",
        )
        .unwrap();
        drop(db);
        crate::storage::initialize(&path).unwrap();
        let db = Connection::open(&path).unwrap();
        let mut n = Summary {
            id: "11111111-1111-1111-1111-111111111111".into(),
            revision: 0,
            title: "secret-title".into(),
            text: "secret-body".into(),
            tags: vec!["secret-tag".into()],
            favorite: true,
            created: 1,
            modified: 2,
            status: Status::Active,
            lifecycle: None,
            notebook: String::new(),
            folder: String::new(),
            journal: None,
            calendar_date: None,
        };
        let doc = serde_json::json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"secret-body"}]}]});
        n.revision = save(&db, n.clone(), doc.clone()).unwrap();
        n.status = Status::Trash;
        assert_eq!(save(&db, n.clone(), doc.clone()).unwrap(), 2);
        assert!(save(&db, n.clone(), doc.clone()).is_err());
        db.execute_batch("DROP TABLE personalization; DROP TABLE recovery_preferences; DROP TABLE appearance_preferences; DROP TABLE tag_catalog; DROP TABLE calendar_preferences; ALTER TABLE documents RENAME TO notes; DELETE FROM schema_migrations WHERE version>=3; PRAGMA user_version=2;").unwrap();
        drop(db);
        crate::storage::initialize(&path).unwrap();
        let db = Connection::open(&path).unwrap();
        n.revision = 0;
        n.status = Status::Active;
        n.journal = Some(Journal {
            date: "2024-02-29".into(),
            prompt: Some("secret-context".into()),
            dismissed: true,
        });
        for prefix in ["2", "3"] {
            n.id.replace_range(..1, prefix);
            assert_eq!(save(&db, n.clone(), doc.clone()).unwrap(), 1);
        }

        // Run a real schema-6 upgrade with DPAPI bodies and a protected catalog.
        db.execute_batch("DROP TABLE personalization; DROP TABLE recovery_preferences; DELETE FROM schema_migrations WHERE version>=7; PRAGMA user_version=6;").unwrap();
        assert!(!valid_date("2023-02-29"));
        assert!(!valid_date("1900-02-29"));
        assert!(valid_date("2000-02-29"));
        drop(db);
        assert!(!std::fs::read(&path)
            .unwrap()
            .windows(7)
            .any(|w| w == b"secret-"));
        crate::storage::initialize(&path).unwrap();
        let db = Connection::open(&path).unwrap();
        let all = list(&db).unwrap();
        assert_eq!(
            all.iter()
                .filter(
                    |n| n.journal.as_ref().is_some_and(|j| j.date == "2024-02-29"
                        && j.dismissed
                        && j.prompt.as_deref() == Some("secret-context"))
                )
                .count(),
            2
        );
        let mut n = all.into_iter().find(|n| n.journal.is_none()).unwrap();
        assert!(matches!(n.status, Status::Trash));
        assert_eq!(read(&db, &n.id, 2).unwrap(), doc);
        n.status = Status::Active;
        assert_eq!(n.calendar_date, None);
        n.calendar_date = Some("2023-02-29".into());
        assert!(save(&db, n.clone(), doc.clone()).is_err());
        n.calendar_date = Some("2024-02-29".into());
        assert_eq!(save(&db, n, doc).unwrap(), 3);
        drop(db);
        let db = Connection::open(&path).unwrap();
        assert!(list(&db)
            .unwrap()
            .iter()
            .any(|n| n.calendar_date.as_deref() == Some("2024-02-29")));
        drop(db);
        std::fs::remove_file(path).unwrap();
    }
}
