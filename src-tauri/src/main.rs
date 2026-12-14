#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod storage;
mod tray;
use tauri::Manager;

#[tauri::command]
fn initialize_storage(app: tauri::AppHandle) -> Result<(), String> {
    let directory = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "Local data directory unavailable.")?;
    std::fs::create_dir_all(&directory).map_err(|_| "Cannot create local data directory.")?;
    storage::initialize(&directory.join("cotidie.sqlite3")).map_err(|_| {
        "Cannot initialize local storage. Check folder permissions and database version.".into()
    })
}

fn main() {
    tauri::Builder::default()
        .plugin(tray::window_state())
        .setup(|app| {
            // An unavailable notification area must not prevent opening the workspace.
            if let Err(error) = tray::install(app) {
                eprintln!("Tray unavailable, using standard close behavior: {error}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![initialize_storage])
        .run(tauri::generate_context!())
        .expect("Unable to start cotidie desktop runtime");
}
