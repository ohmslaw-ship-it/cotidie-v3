use super::{notes::connect, protection::transform, tray::Tray};
use rusqlite::{params, Connection};
use serde_json::Value;
use tauri::{AppHandle, Manager};
use tauri_plugin_window_state::{StateFlags, WindowExt};
use winreg::{enums::*, RegKey};
type Result<T> = std::result::Result<T, &'static str>;
const ERROR: &str = "Cannot access preferences. Check storage and reopen the workspace.";
#[derive(serde::Serialize)]
pub struct Profile {
    revision: u32,
    pub values: Value,
    tray: bool,
}

pub fn read(db: &Connection) -> Result<Profile> {
    let (revision, bytes): (u32, Option<Vec<u8>>) = db
        .query_row(
            "SELECT revision,payload FROM personalization WHERE singleton=1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|_| ERROR)?;
    let values = match bytes {
        Some(b) => {
            let (version, v): (u8, Value) =
                serde_json::from_slice(&transform(&b, false)?).map_err(|_| ERROR)?;
            if version != 1 || !v.is_object() || revision == 0 {
                return Err(ERROR);
            }
            v
        }
        None if revision == 0 => Value::Null,
        None => return Err(ERROR),
    };
    Ok(Profile {
        revision,
        values,
        tray: false,
    })
}
fn configure(app: &AppHandle, v: &Value) -> bool {
    let Some(option) = app.try_state::<Tray>() else {
        return false;
    };
    option
        .close
        .store(v["close"] == true, std::sync::atomic::Ordering::Release);
    option
        .minimize
        .store(v["minimize"] == true, std::sync::atomic::Ordering::Release);
    true
}
#[tauri::command]
pub async fn read_profile(app: AppHandle) -> Result<Profile> {
    let mut p = read(&connect(app.clone())?)?;
    p.tray = configure(&app, &p.values);
    if let Some(window) = app.get_webview_window("main") {
        if p.values["geometry"] != false {
            let _ = window
                .restore_state(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED);
        }
        super::tray::recover_geometry(&window);
    }
    Ok(p)
}
// Keep the native boundary limited to preference fields. The renderer registry
// owns the finite display choices. Only booleans can activate desktop behavior.
fn valid_profile(values: &Value) -> bool {
    let Some(fields) = values.as_object() else {
        return false;
    };
    fields.iter().all(|(k, v)| match k.as_str() {
        "scale" => v
            .as_u64()
            .is_some_and(|n| (85..=125).contains(&n) && n % 5 == 0),
        "size" => v.as_u64().is_some_and(|n| (12..=28).contains(&n)),
        "keys" => v.as_object().is_some_and(|keys| {
            keys.iter().all(|(action, key)| {
                matches!(
                    action.as_str(),
                    "note"
                        | "journal"
                        | "search"
                        | "settings"
                        | "save"
                        | "focus"
                        | "sidebar"
                        | "find"
                ) && key.as_str().is_some_and(|s| s.is_ascii() && s.len() <= 20)
            })
        }),
        "name" | "startup" | "date" | "time" | "density" | "motion" | "font" | "line"
        | "paragraph" | "width" | "toolbar" | "title" | "journal" | "calendar" | "at" | "last"
        | "noteId" | "journalId" | "month" => v
            .as_str()
            .is_some_and(|s| s.chars().count() <= 48 && !s.chars().any(char::is_control)),
        "searches" | "opened" => v.as_array().is_some_and(|items| {
            let queries = k == "searches";
            let mut unique = std::collections::HashSet::new();
            items.len() <= if queries { 10 } else { 5 }
                && items.iter().all(|item| {
                    item.as_str().is_some_and(|s| {
                        unique.insert(s)
                            && if queries {
                                !s.trim().is_empty()
                                    && s.chars().count() <= 256
                                    && !s.chars().any(char::is_control)
                            } else {
                                super::notes::valid_id(s)
                            }
                    })
                })
        }),
        "rememberSearch" | "remember" | "geometry" | "minimize" | "close" | "spell" | "words"
        | "characters" | "reading" | "markdown" | "focusSidebar" | "focusTools" | "focusStats"
        | "prompts" | "systemWeek" | "weeks" | "noteMarks" | "journalMarks" | "greeting"
        | "quick" | "recent" | "highlights" | "reflection" | "activity" | "desktop" | "sound"
        | "reminder" | "sidebarCollapsed" => v.is_boolean(),
        _ => false,
    })
}
pub(super) fn store(
    db: &mut Connection,
    revision: u32,
    values: &Value,
    week: Option<u8>,
) -> Result<u32> {
    let data = serde_json::to_vec(&(1, values)).map_err(|_| ERROR)?;
    if !valid_profile(values) || data.len() > 16384 || revision == u32::MAX {
        return Err(ERROR);
    }
    let tx = db.transaction().map_err(|_| ERROR)?;
    let changed=tx.execute(
 "UPDATE personalization SET revision=revision+1,payload=? WHERE singleton=1 AND revision=?",
 params![transform(&data,true)?,revision],
 ).map_err(|_|ERROR)?;
    if changed != 1 {
        return Err(ERROR);
    }
    if let Some(start) = week {
        if tx
            .execute(
                "UPDATE calendar_preferences SET week_start=? WHERE singleton=1",
                [start],
            )
            .map_err(|_| ERROR)?
            != 1
        {
            return Err(ERROR);
        }
    }
    tx.commit().map_err(|_| ERROR)?;
    revision.checked_add(1).ok_or(ERROR)
}
#[tauri::command]
pub async fn write_profile(
    app: AppHandle,
    revision: u32,
    values: Value,
    week: Option<u8>,
) -> Result<u32> {
    let next = store(&mut connect(app.clone())?, revision, &values, week)?;
    configure(&app, &values);
    Ok(next)
}
#[derive(serde::Serialize)]
pub struct Storage {
    folder: String,
    database: u64,
    journals: u64,
}
#[tauri::command]
pub async fn storage_info(app: AppHandle) -> Result<Storage> {
    let path = app.path().app_local_data_dir().map_err(|_| ERROR)?;
    let database = path
        .join("cotidie.sqlite3")
        .metadata()
        .map_err(|_| ERROR)?
        .len();
    let mut journals = 0;
    for suffix in ["-journal", "-wal", "-shm"] {
        match path.join(format!("cotidie.sqlite3{suffix}")).metadata() {
            Ok(m) => journals += m.len(),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(_) => return Err(ERROR),
        }
    }
    Ok(Storage {
        folder: path.to_string_lossy().into_owned(),
        database,
        journals,
    })
}
#[tauri::command]
pub async fn open_folder(app: AppHandle) -> Result<()> {
    let path = app.path().app_local_data_dir().map_err(|_| ERROR)?;
    let explorer = std::env::var_os("SystemRoot").ok_or(ERROR)?;
    std::process::Command::new(std::path::PathBuf::from(explorer).join("explorer.exe"))
        .arg(path)
        .spawn()
        .map_err(|_| ERROR)?;
    Ok(())
}
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
fn registered(key: &RegKey, name: &str, command: &str) -> Result<bool> {
    match key.get_value::<String, _>(name) {
        Ok(s) if s == command => Ok(true),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(false),
        _ => Err("Cannot verify startup registration. Check Windows startup settings."),
    }
}
#[tauri::command]
pub fn registration(app: AppHandle, enabled: Option<bool>) -> Result<bool> {
    startup(RUN, &app.config().identifier, enabled)
}
fn startup(path: &str, name: &str, enabled: Option<bool>) -> Result<bool> {
    let exe = std::env::current_exe().map_err(|_| ERROR)?;
    let command = format!("\"{}\"", exe.to_str().ok_or(ERROR)?);
    let root = RegKey::predef(HKEY_CURRENT_USER);
    let key = match root.open_subkey_with_flags(path, KEY_READ) {
        Ok(k) => k,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            if enabled != Some(true) {
                return Ok(false);
            }
            root.create_subkey(path).map_err(|_| ERROR)?.0
        }
        Err(_) => return Err(ERROR),
    };
    let current = registered(&key, name, &command)?;
    if let Some(on) = enabled.filter(|v| *v != current) {
        let writer = root
            .open_subkey_with_flags(path, KEY_QUERY_VALUE | KEY_SET_VALUE)
            .map_err(|_| ERROR)?;
        if registered(&writer, name, &command)? != current {
            return Err(ERROR);
        }
        if on {
            if command.encode_utf16().count() > 260 {
                return Err(ERROR);
            }
            writer.set_value(name, &command).map_err(|_| ERROR)?;
        } else {
            writer.delete_value(name).map_err(|_| ERROR)?;
        }
        if registered(&key, name, &command)? != on {
            return Err(ERROR);
        }
        return Ok(on);
    }
    Ok(current)
}

#[test]
fn protected_preferences_roundtrip_conflict_and_week_rollback() {
    let mut db = Connection::open_in_memory().unwrap();
    for sql in [
        include_str!("../migrations/002_notes.sql"),
        include_str!("../migrations/003_journal.sql"),
        include_str!("../migrations/007_recovery.sql"),
        include_str!("../migrations/008_settings.sql"),
    ] {
        db.execute_batch(sql).unwrap();
    }
    let value = serde_json::json!({"name":"Demo profile","close":true,"searches":["private-query"],"opened":["12345678-1234-1234-1234-123456789abc"]});
    assert_eq!(read(&db).unwrap().revision, 0);
    assert!(!valid_profile(
        &serde_json::json!({"text":"not a preference"})
    ));
    assert_eq!(store(&mut db, 0, &value, Some(0)).unwrap(), 1);
    let bytes: Vec<u8> = db
        .query_row("SELECT payload FROM personalization", [], |r| r.get(0))
        .unwrap();
    assert!(!String::from_utf8_lossy(&bytes).contains("Demo profile"));
    assert!(!String::from_utf8_lossy(&bytes).contains("private-query"));
    assert!(!valid_profile(&serde_json::json!({"opened":["bad"]})));
    assert!(!valid_profile(
        &serde_json::json!({"searches":["repeat","repeat"]})
    ));
    assert!(store(&mut db, 0, &serde_json::json!({}), None).is_err());
    assert!(store(&mut db, 1, &serde_json::json!({}), Some(8)).is_err());
    assert_eq!(read(&db).unwrap().values, value);
    assert_eq!(read(&db).unwrap().revision, 1);
}

#[test]
#[ignore = "explicit disposable Windows registry check"]
fn startup_roundtrip() {
    let path = format!(r"Software\cotidie-check-{}", std::process::id());
    let root = RegKey::predef(HKEY_CURRENT_USER);
    let (key, disposition) = root
        .create_subkey_with_options_flags(&path, 1, KEY_ALL_ACCESS)
        .unwrap();
    assert_eq!(disposition, REG_CREATED_NEW_KEY);
    assert!(!startup(&path, "test", None).unwrap());
    assert!(startup(&path, "test", Some(true)).unwrap());
    assert!(startup(&path, "test", None).unwrap());
    assert!(!startup(&path, "test", Some(false)).unwrap());
    key.set_value("test", &"different command").unwrap();
    assert!(startup(&path, "test", Some(false)).is_err());
    assert_eq!(
        key.get_value::<String, _>("test").unwrap(),
        "different command"
    );
    drop(key);
    root.delete_subkey(path).unwrap();
}
