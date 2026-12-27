//! The WebView covers the host's client area. Returning HTMAXBUTTON on the
//! host alone cannot enable Snap Layouts. Keep a non-painting input window
//! over just that button. Tauri still owns the resize border and work area.
use std::{cell::Cell, ptr::null};
use tauri::WebviewWindow;
use windows_sys::{
    w,
    Win32::{
        Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, WPARAM},
        Graphics::Gdi::ValidateRect,
        UI::{
            HiDpi::{GetDpiForWindow, GetSystemMetricsForDpi},
            Input::KeyboardAndMouse::*,
            Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
            WindowsAndMessaging::*,
        },
    },
};

const MAXIMIZE_ID: i32 = 0x434d;

struct Target {
    window: WebviewWindow,
    feedback: Cell<&'static str>,
}

impl Target {
    fn show(&self, state: &'static str) {
        if self.feedback.replace(state) != state {
            let _ = self.window.eval(format!(
                "document.documentElement.dataset.maxButton='{state}'"
            ));
        }
    }
}

fn toggle(hwnd: HWND) -> u32 {
    if unsafe { IsZoomed(hwnd) } != 0 {
        SC_RESTORE
    } else {
        SC_MAXIMIZE
    }
}

fn inside(hwnd: HWND) -> bool {
    let mut bounds = RECT::default();
    let mut point = POINT::default();
    unsafe {
        GetWindowRect(hwnd, &mut bounds) != 0
            && GetCursorPos(&mut point) != 0
            && point.x >= bounds.left
            && point.x < bounds.right
            && point.y >= bounds.top
            && point.y < bounds.bottom
    }
}

unsafe extern "system" fn maximize_proc(
    hwnd: HWND,
    msg: u32,
    wp: WPARAM,
    lp: LPARAM,
    id: usize,
    data: usize,
) -> LRESULT {
    // Owned by this subclass on the UI thread until WM_NCDESTROY.
    let target = &*(data as *const Target);
    match msg {
        WM_NCHITTEST => return HTMAXBUTTON as _,
        WM_ERASEBKGND => return 1,
        WM_PAINT => {
            ValidateRect(hwnd, null());
            return 0;
        }
        WM_NCMOUSEMOVE => {
            let mut tracking = TRACKMOUSEEVENT {
                cbSize: size_of::<TRACKMOUSEEVENT>() as _,
                dwFlags: TME_NONCLIENT | TME_LEAVE,
                hwndTrack: hwnd,
                ..Default::default()
            };
            TrackMouseEvent(&mut tracking);
            target.show("hover");
        }
        WM_NCLBUTTONDOWN | WM_NCLBUTTONDBLCLK => {
            SetCapture(hwnd);
            target.show("pressed");
            return 0;
        }
        WM_MOUSEMOVE if GetCapture() == hwnd => {
            target.show(if inside(hwnd) { "pressed" } else { "" });
        }
        WM_LBUTTONUP if GetCapture() == hwnd => {
            let parent = GetParent(hwnd);
            let activate = inside(hwnd);
            ReleaseCapture();
            if activate {
                PostMessageW(parent, WM_SYSCOMMAND, toggle(parent) as _, 0);
            }
            return 0;
        }
        WM_CAPTURECHANGED | WM_NCMOUSELEAVE if GetCapture() != hwnd => target.show(""),
        WM_NCDESTROY => {
            RemoveWindowSubclass(hwnd, Some(maximize_proc), id);
            drop(Box::from_raw(data as *mut Target));
        }
        _ => {}
    }
    DefSubclassProc(hwnd, msg, wp, lp)
}

// The window starts with its final insets. Changing them at startup would
// deliver a resize to the state plugin before it restores the saved size.
#[tauri::command]
pub fn init_caption(window: WebviewWindow, forced_colors: bool) -> bool {
    // Keep the same frame for the lifetime of the HWND, including Retry.
    if window.is_decorated().unwrap_or(true) {
        return false;
    }
    if let Ok(handle) = window.hwnd() {
        if !unsafe { GetDlgItem(handle.0, MAXIMIZE_ID) }.is_null()
            || (!forced_colors && install(&window, handle.0))
        {
            return true;
        }
    }
    let _ = window.set_decorations(true);
    false
}

fn install(window: &WebviewWindow, parent: HWND) -> bool {
    unsafe {
        let child = CreateWindowExW(
            WS_EX_TRANSPARENT | WS_EX_NOACTIVATE,
            w!("STATIC"),
            null(),
            WS_CHILD | WS_CLIPSIBLINGS,
            0,
            0,
            0,
            0,
            parent,
            MAXIMIZE_ID as _,
            std::ptr::null_mut(),
            null(),
        );
        if child.is_null() {
            return false;
        }
        let data = Box::into_raw(Box::new(Target {
            window: window.clone(),
            feedback: Cell::new(""),
        }));
        if SetWindowSubclass(child, Some(maximize_proc), 1, data as _) == 0 {
            drop(Box::from_raw(data));
            DestroyWindow(child);
            return false;
        }
    }
    true
}

// Match the unzoomed CSS caption, rounding edges separately at fractional DPI.
fn bounds(width: i32, dpi: u32, top: i32) -> RECT {
    let px = |n: i32| (n * dpi as i32 + 48) / 96;
    RECT {
        left: width - px(92),
        top,
        right: width - px(46),
        bottom: px(44),
    }
}

#[tauri::command]
pub fn caption_state(window: WebviewWindow, blocked: bool) -> Result<bool, &'static str> {
    let parent = window.hwnd().map_err(|_| "Window unavailable")?.0;
    unsafe {
        let maximized = IsZoomed(parent) != 0;
        let child = GetDlgItem(parent, MAXIMIZE_ID);
        let mut client = RECT::default();
        if !child.is_null() && GetClientRect(parent, &mut client) != 0 {
            if blocked || IsIconic(parent) != 0 {
                ShowWindow(child, SW_HIDE);
            } else {
                let dpi = GetDpiForWindow(parent);
                let top = if maximized {
                    0
                } else {
                    GetSystemMetricsForDpi(SM_CYFRAME, dpi)
                };
                let r = bounds(client.right, dpi, top);
                SetWindowPos(
                    child,
                    HWND_TOP,
                    r.left,
                    r.top,
                    r.right - r.left,
                    r.bottom - r.top,
                    SWP_NOACTIVATE | SWP_SHOWWINDOW,
                );
            }
        }
        Ok(maximized)
    }
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Action {
    Minimize,
    Toggle,
    Close,
    Drag,
    Menu,
}

#[tauri::command]
pub fn caption_action(window: WebviewWindow, action: Action) -> Result<(), &'static str> {
    let hwnd = window.hwnd().map_err(|_| "Window unavailable")?.0;
    let mut point = POINT::default();
    unsafe {
        let mut msg = WM_SYSCOMMAND;
        let command = match action {
            Action::Minimize => SC_MINIMIZE,
            Action::Toggle => toggle(hwnd),
            // SC_CLOSE goes through WM_CLOSE and Tauri's CloseRequested guard.
            Action::Close => SC_CLOSE,
            Action::Drag | Action::Menu => {
                if GetCursorPos(&mut point) == 0 {
                    return Err("Pointer unavailable");
                }
                ReleaseCapture();
                if matches!(action, Action::Menu) {
                    let menu = GetSystemMenu(hwnd, 0);
                    if menu.is_null() {
                        return Err("System menu unavailable");
                    }
                    let maximized = IsZoomed(hwnd) != 0;
                    for item in [SC_MOVE, SC_SIZE, SC_MAXIMIZE, SC_RESTORE] {
                        let enabled = (item == SC_RESTORE) == maximized;
                        EnableMenuItem(menu, item, if enabled { MF_ENABLED } else { MF_GRAYED });
                    }
                    let item = TrackPopupMenu(
                        menu,
                        TPM_RETURNCMD | TPM_RIGHTBUTTON,
                        point.x,
                        point.y,
                        0,
                        hwnd,
                        null(),
                    );
                    if item == 0 {
                        return Ok(());
                    }
                    item as u32
                } else {
                    msg = WM_NCLBUTTONDOWN;
                    HTCAPTION
                }
            }
        };
        let coords = ((point.y as u16 as u32) << 16) | point.x as u16 as u32;
        if PostMessageW(hwnd, msg, command as _, coords as _) == 0 {
            return Err("Window command unavailable");
        }
    }
    Ok(())
}

#[test]
fn only_maximize_and_never_the_resize_edge() {
    for (dpi, left, right, height) in [
        (96, 1274, 1320, 44),
        (120, 1251, 1308, 55),
        (144, 1228, 1297, 66),
    ] {
        let r = bounds(1366, dpi, 5);
        assert_eq!((r.left, r.top, r.right, r.bottom), (left, 5, right, height));
        assert_eq!(bounds(1366, dpi, 0).top, 0);
    }
}
