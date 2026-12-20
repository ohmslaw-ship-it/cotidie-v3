#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod appearance;
pub mod instance;
mod notes;
pub(crate) mod protection;
mod reminder;
mod settings;
pub(crate) mod storage;
pub mod tray;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::Manager;

#[tauri::command]
fn editor_ready(ready: tauri::State<AtomicBool>) {
    ready.store(true, Ordering::Release)
}

#[tauri::command]
fn finish_close(window: tauri::WebviewWindow) -> Result<(), String> {
    if let Some(option) = window.try_state::<tray::Tray>() {
        if option.hide_on_close() && window.hide().is_ok() {
            return Ok(());
        }
    }
    window.destroy().map_err(|_| "Cannot close window.".into())
}

#[tauri::command]
async fn initialize_storage(app: tauri::AppHandle) -> Result<(), String> {
    let directory = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "Local data directory unavailable.")?;
    std::fs::create_dir_all(&directory).map_err(|_| "Cannot create local data directory.")?;
    storage::initialize(&directory.join("cotidie.sqlite3")).map_err(|_| {
        "Cannot initialize local storage. Check the Windows account, folder permissions and database version.".into()
    })
}

#[tauri::command]
fn cancel_close(window: tauri::WebviewWindow) {
    if let Some(option) = window.try_state::<tray::Tray>() {
        option.quitting.store(false, Ordering::Release);
    }
    tray::show(&window);
}

pub fn builder(owner: instance::Owner) -> tauri::Builder<tauri::Wry> {
    tauri::Builder::default()
        .plugin(tray::window_state(false))
        .setup(move |app| {
            owner.listen(app)?;
            // An unavailable notification area must not prevent opening the workspace.
            match tray::install(app) {
                Ok(option) => {
                    app.manage(option);
                }
                Err(error) => {
                    eprintln!("Tray unavailable, using standard close behavior: {error}");
                }
            }
            Ok(())
        })
        .manage(AtomicBool::new(false))
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.state::<AtomicBool>().load(Ordering::Acquire) {
                    api.prevent_close();
                    if let Some(main) = window.get_webview_window("main") {
                        let _ = main.eval("window.dispatchEvent(new Event('cotidie-close'))");
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            initialize_storage,
            appearance::appearance_preferences,
            appearance::set_appearance,
            appearance::window_appearance,
            notes::calendar_preferences,
            settings::read_profile,
            settings::write_profile,
            settings::registration,
            settings::storage_info,
            settings::open_folder,
            reminder::notify_journal,
            notes::recovery::retention::retention,
            notes::set_daily_prompt,
            notes::tags::list_notes,
            notes::tags::change_tags,
            notes::read_note,
            notes::search::attachment_names,
            notes::search::check_target,
            notes::recovery::transition_documents,
            notes::tags::save_note,
            editor_ready,
            cancel_close,
            finish_close
        ])
}
fn main() {
    let context = tauri::generate_context!();
    let owner = match instance::acquire(&context.config().identifier) {
        Ok(Some(owner)) => owner,
        Ok(None) => return,
        Err(_) => {
            instance::unavailable();
            return;
        }
    };
    builder(owner)
        .run(context)
        .expect("Unable to start cotidie desktop runtime");
}
