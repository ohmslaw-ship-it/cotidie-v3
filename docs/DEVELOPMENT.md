# Windows development

Use Node.js with npm, stable Rust for x86_64-pc-windows-msvc, Visual Studio C++ build tools with Windows SDK and WebView2. This workspace used Node 26.13.0, npm 11.20.0, Rust 1.100.1 and Visual Studio 2022. Install Rustfmt and Clippy with Rust.

From the project root in PowerShell, install dependencies once and launch the development window. The npm desktop commands detect the optional workspace-local Rust installation. Other checkouts use rustup on PATH.

```powershell
npm.cmd ci
npm.cmd run desktop
```

Desktop starts its own Vite server at 127.0.0.1 port 1421. Use `npm.cmd start` for a browser preview at [127.0.0.1:5173](http://127.0.0.1:5173/) or the next free port printed by Vite. These commands use separate cache directories so both can run together. Use the printed HTTP URL. Opening index.html from disk does not compile TypeScript.

If Vite reports a command lock, check the listed PID and URL before restarting that project server. A server running inside a sandbox can hold the lock while remaining unreachable from the desktop. Start the preview in the desktop's network environment. Set `$env:VITE_EMPTY = '1'` before starting development to hide sample records. Production excludes the fixture module.

## Checks

```powershell
npm.cmd run format:check
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
if (Test-Path .tools/cargo/bin/cargo.exe) {
  $env:CARGO_HOME = "$PWD\.tools\cargo"
  $env:RUSTUP_HOME = "$PWD\.tools\rustup"
  $env:Path = "$env:CARGO_HOME\bin;$env:Path"
}
Push-Location src-tauri
cargo fmt --check
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
cargo run --locked --example window_check
Pop-Location
npm.cmd run build:desktop
.\src-tauri\target\release\cotidie.exe
```

Use `npm.cmd run format` and `cargo fmt` in their respective directories to reformat. The desktop build creates an unbundled executable. No installer is configured. Launch the exact workspace path to avoid confusing it with another installed copy.

## Smoke checks

The window_check example opens three short-lived Windows processes under a separate local.cotidie.check profile. It checks real window dimensions, position, state across restarts and close behavior. It sets the native tray checkbox and calls the registered Show and Quit handlers directly. Verify the Explorer notification-area menu separately. The test uses a blank webview so it can run without a development server.

Check the release Home for empty lists, zero counts and no sample label. Check development with Ctrl+K, arrow keys, Escape, route links, prompt refresh and Write in Journal. Check keyboard focus and narrow panes. Compare 1366×768 and 1920×1080 with the reference and inspect 4K at display scaling.

Resize and restart. Verify geometry, minimize, maximize and restore. Enable Close to tray this session from the tray menu, close, select Show cotidie and then Quit. Confirm ordinary close exits on a fresh launch. Verify migration metadata in `%LOCALAPPDATA%\local.cotidie.foundation\cotidie.sqlite3`. Do not put personal writing in this unprotected build.
