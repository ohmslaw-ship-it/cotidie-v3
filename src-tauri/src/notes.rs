use super::protection::transform;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::Manager;

type Result<T> = std::result::Result<T, &'static str>;
const ERROR: &str = "Local note storage unavailable.";
const CONFLICT: &str = "Note changed or unavailable. Reopen before editing.";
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
    notebook: String,
    folder: String,
}
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "lowercase")]
enum Status {
    Active,
    Archived,
    Trash,
}

fn valid_id(id: &str) -> bool {
    id.len() == 36 && id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
}
fn connect(app: tauri::AppHandle) -> Result<Connection> {
    let path = app
        .path()
        .app_local_data_dir()
        .map_err(|_| ERROR)?
        .join("cotidie.sqlite3");
    Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)
        .map_err(|_| ERROR)
}
fn list(db: &Connection) -> Result<Vec<Summary>> {
    let mut stmt = db
        .prepare("SELECT id,revision,summary FROM notes")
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
    rows.map(|row| {
        let (id, revision, bytes) = row.map_err(|_| ERROR)?;
        let note: Summary =
            serde_json::from_slice(&transform(&bytes, false)?).map_err(|_| ERROR)?;
        if note.id != id || note.revision != revision {
            return Err(ERROR);
        }
        Ok(note)
    })
    .collect()
}
fn read(db: &Connection, id: &str, revision: u32) -> Result<Value> {
    if !valid_id(id) {
        return Err(ERROR);
    }
    let bytes: Vec<u8> = db
        .query_row(
            "SELECT document FROM notes WHERE id=? AND revision=?",
            params![id, revision],
            |r| r.get(0),
        )
        .map_err(|_| CONFLICT)?;
    let (key, version, content): (String, u32, Value) =
        serde_json::from_slice(&transform(&bytes, false)?).map_err(|_| ERROR)?;
    if key != id || version != revision {
        return Err(ERROR);
    }
    Ok(content)
}
fn save(db: &Connection, mut note: Summary, content: Value) -> Result<u32> {
    if !valid_id(&note.id)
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
            "INSERT INTO notes(id,revision,summary,document) VALUES (?,1,?,?)",
            params![note.id, summary, document],
        )
    } else {
        db.execute(
            "UPDATE notes SET revision=revision+1,summary=?,document=? WHERE id=? AND revision=?",
            params![summary, document, note.id, previous],
        )
    }
    .map_err(|_| ERROR)?;
    if changed != 1 {
        return Err(CONFLICT);
    }
    Ok(note.revision)
}
#[tauri::command]
pub async fn list_notes(app: tauri::AppHandle) -> Result<Vec<Summary>> {
    list(&connect(app)?)
}
#[tauri::command]
pub async fn read_note(app: tauri::AppHandle, id: String, revision: u32) -> Result<Value> {
    read(&connect(app)?, &id, revision)
}
#[tauri::command]
pub async fn save_note(app: tauri::AppHandle, note: Summary, content: Value) -> Result<u32> {
    save(&connect(app)?, note, content)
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
            notebook: String::new(),
            folder: String::new(),
        };
        let doc = serde_json::json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"secret-body"}]}]});
        n.revision = save(&db, n.clone(), doc.clone()).unwrap();
        n.status = Status::Trash;
        assert_eq!(save(&db, n.clone(), doc.clone()).unwrap(), 2);
        assert!(save(&db, n, doc.clone()).is_err());
        drop(db);
        assert!(!std::fs::read(&path)
            .unwrap()
            .windows(7)
            .any(|w| w == b"secret-"));
        crate::storage::initialize(&path).unwrap();
        let db = Connection::open(&path).unwrap();
        let mut n = list(&db).unwrap().pop().unwrap();
        assert!(matches!(n.status, Status::Trash));
        assert_eq!(read(&db, &n.id, 2).unwrap(), doc);
        n.status = Status::Active;
        assert_eq!(save(&db, n, doc).unwrap(), 3);
        drop(db);
        std::fs::remove_file(path).unwrap();
    }
}
