#[path = "tray/geometry.rs"]
mod geometry;
use tauri::{
    menu::{Menu, MenuEvent, MenuItem},
    tray::TrayIconBuilder,
    Manager, WindowEvent,
};

use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
#[derive(Default)]
pub struct Behavior {
    pub close: AtomicBool,
    pub minimize: AtomicBool,
    pub quitting: AtomicBool,
}
pub type Tray = Arc<Behavior>;
impl Behavior {
    pub fn hide_on_close(&self) -> bool {
        self.close.load(Ordering::Acquire) && !self.quitting.load(Ordering::Acquire)
    }
}
pub fn window_state(restore: bool) -> tauri::plugin::TauriPlugin<tauri::Wry> {
    use tauri_plugin_window_state::StateFlags;
    let builder = tauri_plugin_window_state::Builder::default();
    (if restore {
        builder
    } else {
        builder.skip_initial_state("main")
    })
    .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
    .build()
}

pub fn show(window: &tauri::WebviewWindow) {
    let _ = window.unminimize();
    recover_geometry(window);
    let _ = window.show();
    let _ = window.set_focus();
}

pub fn recover_geometry(window: &tauri::WebviewWindow) {
    let _ = geometry::recover(window);
}

pub fn menu_action(app: &tauri::AppHandle, event: MenuEvent, option: &Tray) {
    match event.id.as_ref() {
        "show" => {
            if let Some(window) = app.get_webview_window("main") {
                show(&window);
            }
        }
        "quit" => {
            // Let the main window finish normal WebView2 and state cleanup.
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                option.quitting.store(true, Ordering::Release);
                if window.close().is_err() {
                    option.quitting.store(false, Ordering::Release);
                    let _ = window.show();
                }
                return;
            }
            app.exit(0);
        }
        _ => {}
    }
}

pub fn install(app: &mut tauri::App) -> Result<Tray, Box<dyn std::error::Error>> {
    let show = MenuItem::with_id(app, "show", "Show cotidie", true, None::<&str>)?;
    let option = Tray::default();
    let quit = MenuItem::with_id(app, "quit", "Quit cotidie", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    let window = app
        .get_webview_window("main")
        .ok_or("Missing main window")?;
    let menu_option = option.clone();
    TrayIconBuilder::with_id("cotidie")
        .icon(
            app.default_window_icon()
                .ok_or("Missing window icon")?
                .clone(),
        )
        .tooltip("cotidie")
        .menu(&menu)
        .on_menu_event(move |app, event| menu_action(app, event, &menu_option))
        .build(app)?;
    // Only intercept close after the tray and its recovery menu exist.

    let target = window.clone();
    let close_to_tray = option.clone();
    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::Resized(_))
            && close_to_tray
                .minimize
                .load(std::sync::atomic::Ordering::Acquire)
            && target.is_minimized().unwrap_or(false)
        {
            let _ = target.hide();
        }
        if let WindowEvent::CloseRequested { api, .. } = event {
            if target
                .try_state::<std::sync::atomic::AtomicBool>()
                .is_some_and(|s| s.load(std::sync::atomic::Ordering::Acquire))
            {
                return;
            }
            if close_to_tray.hide_on_close() && target.hide().is_ok() {
                api.prevent_close();
            }
        }
    });
    Ok(option)
}
