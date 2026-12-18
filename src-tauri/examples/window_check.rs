//! Run explicitly on a Windows desktop. Uses a separate application identifier.
//! Each phase gets a fresh event loop and the same temporary window-state file.
#[path = "../src/tray.rs"]
mod tray;
use std::{
    process::Command,
    thread,
    time::{Duration, Instant},
};
use tauri::{menu::MenuEvent, LogicalSize, Manager, PhysicalPosition};

fn wait_for(label: &str, ready: impl Fn() -> bool) {
    let start = Instant::now();
    while !ready() {
        assert!(
            start.elapsed() < Duration::from_secs(5),
            "Timed out: {label}"
        );
        thread::sleep(Duration::from_millis(50));
    }
    println!("PASS {label}");
}

fn main() {
    let args: Vec<_> = std::env::args().collect();
    if args.len() == 1 {
        let profile = format!("local.cotidie.check.p{}", std::process::id());
        for phase in ["resize", "tray", "restart"] {
            let status = Command::new(&args[0])
                .args([phase, &profile])
                .status()
                .unwrap();
            assert!(status.success(), "{phase} failed: {status}");
        }
        println!("PASS normal exit and tray Quit");
        return;
    }
    let mut context = tauri::generate_context!();
    assert!(args[2].starts_with("local.cotidie.check."));
    context.config_mut().identifier = args[2].clone();
    context.config_mut().app.windows[0].visible = true;
    // Exercise native behavior independently of a running Vite server.
    context.config_mut().app.windows[0].url =
        tauri::WebviewUrl::External("about:blank".parse().unwrap());
    let phase = args[1].clone();
    let app = tauri::Builder::default()
        .plugin(tray::window_state(true))
        .setup(move |app| {
            let option = tray::install(app)?;
            assert!(app.tray_by_id("cotidie").is_some());
            let window = app.get_webview_window("main").unwrap();
            thread::spawn(move || {
                let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                    let handle = window.app_handle();
                    let position = PhysicalPosition::new(70, 80);
                    let size = LogicalSize::new(990.0, 610.0);
                    let geometry = || {
                        window.inner_size().unwrap()
                            == size.to_physical(window.scale_factor().unwrap())
                            && window.outer_position().unwrap() == position
                    };
                    wait_for("visible on startup", || window.is_visible().unwrap());
                    assert!(!option.hide_on_close());
                    match phase.as_str() {
                        "resize" => {
                            window.set_size(size).unwrap();
                            window.set_position(position).unwrap();
                            wait_for("resize and move", geometry);
                            window.close().unwrap();
                        }
                        "tray" => {
                            wait_for("restored position and size", geometry);
                            option
                                .close
                                .store(true, std::sync::atomic::Ordering::Release);
                            window.close().unwrap();
                            wait_for("close hides without exiting", || {
                                !window.is_visible().unwrap()
                            });
                            tray::menu_action(handle, MenuEvent { id: "show".into() }, &option);
                            wait_for("tray Show", || {
                                window.is_visible().unwrap() && !window.is_minimized().unwrap()
                            });
                            window.maximize().unwrap();
                            wait_for("maximize", || window.is_maximized().unwrap());
                            window.close().unwrap();
                            wait_for("close maximized to tray", || !window.is_visible().unwrap());
                            tray::menu_action(handle, MenuEvent { id: "quit".into() }, &option);
                        }
                        "restart" => {
                            wait_for("restored maximization", || window.is_maximized().unwrap());
                            window.unmaximize().unwrap();
                            wait_for("restored normal geometry", geometry);
                            window.close().unwrap();
                        }
                        _ => unreachable!(),
                    }
                }));
                if result.is_err() {
                    std::process::exit(1)
                }
            });
            Ok(())
        })
        .build(context)
        .unwrap();
    thread::spawn(|| {
        thread::sleep(Duration::from_secs(25));
        std::process::exit(2)
    });
    std::process::exit(app.run_return(|_, _| {}));
}
