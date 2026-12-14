use tauri::{
    menu::{CheckMenuItem, Menu, MenuEvent, MenuItem},
    tray::TrayIconBuilder,
    Manager, WindowEvent,
};

pub fn window_state() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    use tauri_plugin_window_state::StateFlags;
    tauri_plugin_window_state::Builder::default()
        .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
        .build()
}

pub fn menu_action(app: &tauri::AppHandle, event: MenuEvent, option: &CheckMenuItem<tauri::Wry>) {
    match event.id.as_ref() {
        "show" => {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }
        "quit" => {
            // Let the main window finish normal WebView2 and state cleanup.
            if let Some(window) = app.get_webview_window("main") {
                if option.set_checked(false).is_err() || window.close().is_err() {
                    let _ = window.show();
                }
                return;
            }
            app.exit(0);
        }
        _ => {}
    }
}

pub fn install(
    app: &mut tauri::App,
) -> Result<CheckMenuItem<tauri::Wry>, Box<dyn std::error::Error>> {
    let show = MenuItem::with_id(app, "show", "Show cotidie", true, None::<&str>)?;
    let option = CheckMenuItem::new(app, "Close to tray this session", true, false, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit cotidie", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &option, &quit])?;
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
        if let WindowEvent::CloseRequested { api, .. } = event {
            if target
                .try_state::<std::sync::atomic::AtomicBool>()
                .is_some_and(|s| s.load(std::sync::atomic::Ordering::Acquire))
            {
                return;
            }
            if close_to_tray.is_checked().unwrap_or(false) && target.hide().is_ok() {
                api.prevent_close();
            }
        }
    });
    Ok(option)
}
