//! The main thread owns the mutex until process exit. No PID file to repair.
use std::{
    io,
    os::windows::{
        ffi::OsStrExt,
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
    },
    ptr::null,
};
use tauri::Manager;
use windows_sys::Win32::{
    Foundation::{HANDLE, WAIT_ABANDONED, WAIT_OBJECT_0, WAIT_TIMEOUT},
    System::Threading::{CreateEventW, CreateMutexW, SetEvent, WaitForSingleObject, INFINITE},
    UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR},
};

pub struct Owner {
    mutex: OwnedHandle,
    wake: OwnedHandle,
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain([0]).collect()
}

fn owned(handle: HANDLE) -> io::Result<OwnedHandle> {
    if handle.is_null() {
        return Err(io::Error::last_os_error());
    }
    // Only called with fresh non-null CreateMutexW/CreateEventW handles.
    Ok(unsafe { OwnedHandle::from_raw_handle(handle) })
}

pub fn acquire(identifier: &str) -> io::Result<Option<Owner>> {
    // Same known folder and fixed identifier as Tauri's app_local_data_dir.
    // Stable across builds. Never accept a profile override from production argv.
    let profile = dirs::data_local_dir()
        .ok_or_else(|| io::Error::other("Local data unavailable"))?
        .join(identifier);
    let key = profile
        .as_os_str()
        .encode_wide()
        .fold(0xcbf29ce484222325_u64, |v, c| {
            (v ^ u64::from(c)).wrapping_mul(0x100000001b3)
        });
    let name = format!(r"Global\cotidie-{key:016x}");
    // Default token ACL, non-inheritable handles. Create the auto-reset event
    // first so a launch during setup cannot miss the listener.
    unsafe {
        let wake = owned(CreateEventW(
            null(),
            0,
            0,
            wide(&format!("{name}-show")).as_ptr(),
        ))?;
        let mutex = owned(CreateMutexW(null(), 0, wide(&name).as_ptr()))?;
        let mut result = WaitForSingleObject(mutex.as_raw_handle(), 0);
        if result == WAIT_TIMEOUT {
            if SetEvent(wake.as_raw_handle()) == 0 {
                return Err(io::Error::last_os_error());
            }
            // Allow an owner already tearing down to hand off to this launch.
            result = WaitForSingleObject(mutex.as_raw_handle(), 650);
        }
        match result {
            WAIT_OBJECT_0 | WAIT_ABANDONED => Ok(Some(Owner { mutex, wake })),
            WAIT_TIMEOUT => Ok(None),
            _ => Err(io::Error::last_os_error()),
        }
    }
}

impl Owner {
    pub fn listen(self, app: &tauri::App) -> io::Result<()> {
        let window = app
            .get_webview_window("main")
            .ok_or_else(|| io::Error::other("Missing window"))?;
        app.manage(self.mutex);
        let wake = std::sync::Arc::new(self.wake);
        let stop = wake.clone();
        let closed = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
        let done = closed.clone();
        window.on_window_event(move |event| {
            if matches!(event, tauri::WindowEvent::Destroyed) {
                done.store(true, std::sync::atomic::Ordering::Release);
                unsafe {
                    SetEvent(stop.as_raw_handle());
                }
            }
        });
        std::thread::Builder::new()
            .name("activation".into())
            .spawn(move || {
                // Wake only on a launch or final destruction. The thread owns a
                // handle reference throughout the wait. No command line is passed.
                while unsafe { WaitForSingleObject(wake.as_raw_handle(), INFINITE) }
                    == WAIT_OBJECT_0
                    && !closed.load(std::sync::atomic::Ordering::Acquire)
                {
                    super::tray::show(&window);
                }
            })?;
        Ok(())
    }
}

pub fn unavailable() {
    startup_error("Could not verify exclusive access to this workspace. Check the Windows account and close any older copies before retrying.");
}

pub fn startup_error(message: &str) {
    unsafe {
        MessageBoxW(
            std::ptr::null_mut(),
            wide(message).as_ptr(),
            wide("cotidie").as_ptr(),
            MB_ICONERROR,
        );
    }
}
