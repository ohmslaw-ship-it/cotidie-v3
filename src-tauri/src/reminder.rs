use super::{notes::connect, protection::transform, settings::read};
use tauri::{Manager, WebviewWindow};
use windows_sys::Win32::{
    Foundation::HWND,
    System::SystemInformation::GetLocalTime,
    UI::{
        Shell::*,
        WindowsAndMessaging::{
            KillTimer, LoadIconW, SetTimer, IDI_APPLICATION, WM_APP, WM_NCDESTROY, WM_TIMER,
        },
    },
};
const MESSAGE: u32 = WM_APP + 543;
const ERROR: &str = "Windows could not send the reminder.";
type Result<T> = std::result::Result<T, &'static str>;
thread_local! {static TARGET:std::cell::RefCell<Option<WebviewWindow>>=const{std::cell::RefCell::new(None)};}
fn icon(hwnd: HWND) -> NOTIFYICONDATAW {
    NOTIFYICONDATAW {
        cbSize: size_of::<NOTIFYICONDATAW>() as u32,
        hWnd: hwnd,
        uID: MESSAGE,
        ..Default::default()
    }
}
// Installed on the WebView window thread. No renderer data enters the OS message.
unsafe extern "system" fn callback(
    hwnd: HWND,
    msg: u32,
    w: usize,
    l: isize,
    id: usize,
    _: usize,
) -> isize {
    if msg == WM_TIMER && w == MESSAGE as usize {
        KillTimer(hwnd, w);
        Shell_NotifyIconW(NIM_DELETE, &icon(hwnd));
        return 0;
    }
    if msg == MESSAGE && w == MESSAGE as usize {
        if l as u32 == NIN_BALLOONSHOW {
            TARGET.with(|t| {
                if let Some(window) = t.borrow().as_ref() {
                    let _ =
                        window.eval("window.dispatchEvent(new Event('cotidie-reminder-shown'))");
                }
            });
        }
        if l as u32 == NIN_BALLOONUSERCLICK {
            TARGET.with(|t| {
                if let Some(window) = t.borrow().as_ref() {
                    let _ = window.show();
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                    let _ = window.eval("location.hash='#/journal'");
                }
            });
        }
        if matches!(
            l as u32,
            NIN_BALLOONUSERCLICK | NIN_BALLOONHIDE | NIN_BALLOONTIMEOUT
        ) {
            KillTimer(hwnd, MESSAGE as usize);
            Shell_NotifyIconW(NIM_DELETE, &icon(hwnd));
        }
        return 0;
    }
    if msg == WM_NCDESTROY {
        Shell_NotifyIconW(NIM_DELETE, &icon(hwnd));
        TARGET.with(|t| t.replace(None));
        RemoveWindowSubclass(hwnd, Some(callback), id);
    }
    DefSubclassProc(hwnd, msg, w, l)
}
fn copy(to: &mut [u16], s: &str) {
    for (dst, src) in to.iter_mut().zip(s.encode_utf16()) {
        *dst = src
    }
}
fn send(window: WebviewWindow, sound: bool) -> Result<()> {
    let hwnd = window.hwnd().map_err(|_| ERROR)?.0;
    let mut n = icon(hwnd);
    n.uFlags = NIF_ICON | NIF_MESSAGE;
    n.hIcon = unsafe { LoadIconW(std::ptr::null_mut(), IDI_APPLICATION) };
    n.uCallbackMessage = MESSAGE;
    n.dwInfoFlags = NIIF_INFO | NIIF_RESPECT_QUIET_TIME | if sound { 0 } else { NIIF_NOSOUND };
    copy(&mut n.szInfoTitle, "cotidie");
    copy(&mut n.szInfo, "Take a moment to write in your journal.");
    // Synchronous Tauri command on the owning UI thread. The Shell copies the fixed buffers.
    unsafe {
        let mut state = 0;
        if SHQueryUserNotificationState(&mut state) < 0 || state != QUNS_ACCEPTS_NOTIFICATIONS {
            return Err(ERROR);
        }
        if SetWindowSubclass(hwnd, Some(callback), MESSAGE as usize, 0) == 0 {
            return Err(ERROR);
        }
        TARGET.with(|t| t.replace(Some(window)));
        Shell_NotifyIconW(NIM_DELETE, &n);
        if Shell_NotifyIconW(NIM_ADD, &n) == 0 {
            return Err(ERROR);
        }
        if SetTimer(hwnd, MESSAGE as usize, 120000, None) == 0 {
            Shell_NotifyIconW(NIM_DELETE, &n);
            return Err(ERROR);
        }
        n.uFlags = NIF_INFO;
        if Shell_NotifyIconW(NIM_MODIFY, &n) == 0 {
            Shell_NotifyIconW(NIM_DELETE, &n);
            return Err(ERROR);
        }
    }
    Ok(())
}
#[tauri::command]
pub fn notify_journal(window: WebviewWindow, day: String, at: String) -> Result<()> {
    let mut db = connect(window.app_handle().clone())?;
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(|_| ERROR)?;
    let p = read(&tx)?.values;
    let mut now = Default::default();
    unsafe { GetLocalTime(&mut now) };
    let today = format!("{:04}-{:02}-{:02}", now.wYear, now.wMonth, now.wDay);
    if day != today || p["desktop"] != true || p["reminder"] != true || p["at"] != at {
        return Ok(());
    }
    let (h, m) = at.split_once(':').ok_or(ERROR)?;
    let h = h.parse::<i32>().map_err(|_| ERROR)?;
    let m = m.parse::<i32>().map_err(|_| ERROR)?;
    if !(0..24).contains(&h)
        || !(0..60).contains(&m)
        || !(0..60).contains(&((now.wHour as i32 - h) * 60 + now.wMinute as i32 - m))
    {
        return Ok(());
    }
    if !claim(&tx, &day)? {
        return Ok(());
    }
    tx.commit().map_err(|_| ERROR)?;
    send(window, p["sound"] == true)
}
fn claim(tx: &rusqlite::Transaction<'_>, day: &str) -> Result<bool> {
    let prior: Option<Vec<u8>> = tx
        .query_row("SELECT reminder FROM personalization", [], |r| r.get(0))
        .map_err(|_| ERROR)?;
    if let Some(bytes) = prior {
        if transform(&bytes, false)?.as_slice() >= day.as_bytes() {
            return Ok(false);
        }
    }
    tx.execute(
        "UPDATE personalization SET reminder=?",
        [transform(day.as_bytes(), true)?],
    )
    .map_err(|_| ERROR)?;
    Ok(true)
}

#[test]
fn reminder_watermark_survives_restart_and_clock_reversal() {
    let mut db = rusqlite::Connection::open_in_memory().unwrap();
    db.execute_batch(include_str!("../migrations/007_recovery.sql"))
        .unwrap();
    db.execute_batch(include_str!("../migrations/008_settings.sql"))
        .unwrap();
    for (day, expected) in [
        ("2026-12-01", true),
        ("2026-12-01", false),
        ("2026-11-30", false),
        ("2026-12-02", true),
    ] {
        let tx = db.transaction().unwrap();
        assert_eq!(claim(&tx, day).unwrap(), expected);
        tx.commit().unwrap();
    }
}
