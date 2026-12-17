use super::notes::connect;
use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

type Result<T> = std::result::Result<T, &'static str>;
const ERROR: &str = "Appearance preferences unavailable.";

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Preferences {
    mode: String,
    fixed: String,
    starts: [u16; 4],
    smooth: bool,
    artwork: bool,
}

fn read(db: &Connection) -> Result<Option<serde_json::Value>> {
    let json: Option<String> = db
        .query_row(
            "SELECT settings FROM appearance_preferences WHERE singleton=1",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|_| ERROR)?;
    Ok(json.and_then(|value| serde_json::from_str(&value).ok()))
}

fn write(db: &Connection, prefs: Preferences) -> Result<()> {
    if !matches!(prefs.mode.as_str(), "adaptive" | "fixed" | "system")
        || !matches!(
            prefs.fixed.as_str(),
            "soft-dawn" | "quiet-sage" | "amber-dusk" | "lunar-stillness"
        )
        || prefs.starts.iter().any(|&time| time >= 1440)
        || (0..4)
            .filter(|&i| prefs.starts[i] >= prefs.starts[(i + 1) % 4])
            .count()
            != 1
        || prefs
            .starts
            .iter()
            .enumerate()
            .any(|(i, t)| prefs.starts[..i].contains(t))
    {
        return Err(ERROR);
    }
    let json = serde_json::to_string(&prefs).map_err(|_| ERROR)?;
    db.execute("INSERT INTO appearance_preferences VALUES(1,?1) ON CONFLICT(singleton) DO UPDATE SET settings=?1 WHERE settings<>?1", [json]).map_err(|_| ERROR)?;
    Ok(())
}

#[tauri::command]
pub async fn appearance_preferences(app: tauri::AppHandle) -> Result<Option<serde_json::Value>> {
    read(&connect(app)?)
}
#[tauri::command]
pub async fn set_appearance(app: tauri::AppHandle, prefs: Preferences) -> Result<()> {
    write(&connect(app)?, prefs)
}

#[tauri::command]
pub fn window_appearance(
    window: tauri::WebviewWindow,
    dark: bool,
    system: bool,
    background: [u8; 3],
    reveal: bool,
) -> Result<()> {
    let theme = if dark {
        tauri::Theme::Dark
    } else {
        tauri::Theme::Light
    };
    let _ = window.set_theme((!system).then_some(theme));
    let [r, g, b] = background;
    let _ = window.set_background_color(Some(tauri::window::Color(r, g, b, 255)));
    if reveal {
        window.show().map_err(|_| "Cannot show window.")?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn appearance_round_trip_and_rejection() {
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch(include_str!("../migrations/006_appearance.sql"))
            .unwrap();
        assert!(read(&db).unwrap().is_none());
        let mut prefs = Preferences {
            mode: "fixed".into(),
            fixed: "lunar-stillness".into(),
            starts: [270, 600, 940, 0],
            smooth: false,
            artwork: true,
        };
        write(&db, prefs.clone()).unwrap();
        let saved = read(&db).unwrap();
        assert_eq!(saved, Some(serde_json::to_value(&prefs).unwrap()));
        prefs.starts[1] = 270;
        assert!(write(&db, prefs).is_err());
        assert_eq!(read(&db).unwrap(), saved);
    }
}
