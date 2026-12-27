# Windows development

Use Node.js with npm, stable Rust for x86_64-pc-windows-msvc, Visual Studio C++ build tools with Windows SDK and WebView2. This workspace used Node 26.13.0, npm 11.20.0, Rust 1.100.1 and Visual Studio 2022. Install Rustfmt and Clippy with Rust.

From the project root in PowerShell, install dependencies once and launch the development window. The npm desktop commands detect the optional workspace-local Rust installation. Other checkouts use rustup on PATH.

```powershell
npm.cmd ci
npm.cmd run desktop
```

Desktop starts its own Vite server at 127.0.0.1 port 1421. Use `npm.cmd start` for a browser preview at [127.0.0.1:5173](http://127.0.0.1:5173/) or the next free port printed by Vite. These commands use separate cache directories so both can run together. Use the printed HTTP URL. Opening index.html from disk does not compile TypeScript.

If Vite reports a command lock, check the listed PID and URL before restarting that project server. A server running inside a sandbox can hold the lock while remaining unreachable from the desktop. Start the preview in the desktop's network environment. Set `$env:VITE_EMPTY = '1'` before starting development to hide sample records. Browser edits are temporary. The desktop development runtime uses the Windows database and excludes fixtures, as does production. Use the isolated native check for disposable records.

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
cargo run --locked --features custom-protocol --example notes_check
Pop-Location
npm.cmd run build:desktop
.\src-tauri\target\release\cotidie.exe
```

Use `npm.cmd run format` and `cargo fmt` in their respective directories to reformat. The desktop build creates an unbundled executable. Launch the exact workspace path to avoid confusing it with another installed copy. During verification use only the isolated examples and installer profiles. The normal launcher opens the real library.

## Phase 11 packaging

Run the checks above and the Phase 10 suites below. From the root in PowerShell 7 with Cargo configured, run the following for [private packaging](PACKAGING.md). Keep normal copies closed.

```powershell
npm.cmd run check:package
npm.cmd run package:windows
pwsh.exe -NoProfile -File scripts/installer-check.ps1
```

The check builds two NSIS versions under a unique product and identifier in the explicit target directory, seeds a test-only DPAPI library, launches and closes the installed app, and tests blocked and successful upgrades, downgrade, repair, removal and reinstall. It creates transient Windows shortcuts and registration. Use an isolated Windows session. Allow space for separate build outputs and disposable profile data. The test deliberately leaves the protected profile for inspection. Never run check overlays against the normal profile or treat a synthetic installer as the handoff artifact.

## Smoke checks

For the [integrated caption review](APPEARANCE.md#integrated-windows-title-bar--phase-122c3), rebuild dist first. The blank window_check checks the Tauri frame, geometry and tray without HTML. The notes_check creation phase clicks the rendered Close button while the new title is pending and uses ordinary close for the standard frame fallback. Run reliability_check for failed Quit recovery. Use an isolated profile for interactive tests. Check that dragging empty space moves the window, that dragging from an interactive control never does, and that opening a dialog disables the native maximize target. Compare the maximize hit area and glyph after a monitor move, restoration, snapping and a change of interface scale.

The window_check example opens three short-lived Windows processes under a separate local.cotidie.check profile. It checks real window dimensions, position, state across restarts and close behavior. It sets the native tray checkbox and calls the registered Show and Quit handlers directly. Verify the Explorer notification-area menu separately. The test uses a blank webview so it can run without a development server.

Check the release Home for empty lists, zero counts and no sample label. Check development with Ctrl+K, arrow keys, Escape, route links, prompt refresh and Write in Journal. Check keyboard focus and narrow panes. Compare 1366×768 and 1920×1080 with the reference and inspect 4K at display scaling.

Resize and restart. Verify geometry, minimize, maximize and restore. Enable Close to system tray in Settings → General, close, select Show cotidie and then Quit. Confirm ordinary close exits on a fresh launch. Verify migration metadata in `%LOCALAPPDATA%\local.cotidie.foundation\cotidie.sqlite3`. The notes_check example uses a separate local.cotidie.notescheck profile and embedded dist assets. It creates disposable text and a file attachment, closes after a title change, relaunches to verify all three, then tests hiding and closing. Two additional processes create a disposable Journal entry, dismiss its prompt, close with pending edits and verify both writing types after restart. Rebuild the frontend before running it.

For browser smoke testing, create a note from Home, format text, insert a checklist, toggle a task, add a tag and favorite, then use Move to assign a notebook and folder. Check local filters and global search. Duplicate and delete the copy, then open Archive → Trash and restore. Verify that editor undo stays within one document. Check media insertion, download, long text, focus mode and layout at 760, 1024, 1366, 1672 and 1920 pixels. Never use personal text for browser tests.

For Journal, compare with references/journal-interface.png. Check Home prompt handoff, same-day selection, editing dates, activity dots, tags, favorite search, Archive and Trash. Check that month browsing alone creates nothing. Run the date and switching suite under several time zones in a temporary PowerShell session.

```powershell
foreach ($zone in 'America/Los_Angeles','Pacific/Kiritimati','Asia/Kolkata') {
  $env:TZ = $zone
  npm.cmd test -- src/features/journal/model.test.ts
}
```

Calendar adds two more notes_check processes. They check both writing types, create a note on yesterday, restart on today and reopen the assigned note. Use disposable profiles to avoid upgrading personal databases during verification. Run the time zone loop above with src/features/calendar/model.test.ts alongside the Journal suite. Compare Calendar against references/calendar-interface.png. Check the narrow details toggle, month jump, keyboard selection, manual assignment and clearing, journal date moves, Archive, Trash and restore. Verify that Home counts creations and Calendar deduplicates assigned notes.

## Tags checks

Build dist before notes_check. Its last two launches add a tag in Notes, apply it to remaining untagged writing, restart and open a linked journal entry. Keep the isolated identifier. Run npm.cmd test -- src/features/tags for model, pagination, global search and editor integration coverage. Rust tests exercise protected migration, rollback, duplicate names, stale revisions, bulk updates, merge overlap and recovery.

Compare both Tags states with references/tags-overview.png and references/tags-organization.png. Test narrow pane switching, arrow keys, inline assignment creation, cancel, delete and restore via the sliders filter. Verify active counts after archiving, and that selection clears across filters and pages. Use the browser preview or an isolated Windows profile for disposable writing.

## Appearance checks

Run `npm.cmd test -- src/features/appearance` for schedule, media events, cleanup, contrast, preference and clock regression tests. Rebuild dist before running notes_check. Following the eight writing and three recovery processes, five additional launches customize a start time, turn off smooth transitions, choose Lunar Stillness and check every fixed theme on restart in the isolated profile. The window_check blank test window explicitly starts visible because it has no frontend to reveal it.

Use browser sample data for visual review. Compare the [four Home captures](APPEARANCE.md) at the same viewport and clock time. Exercise both switches, invalid times, reset, system appearance changes, editor selection and undo during transitions, and keyboard access to time inputs. For native testing keep older processes closed. Opening the standard executable upgrades its profile to schema 8. Use the isolated checks for disposable data.

## Archive checks

Run `npm.cmd test -- src/features/archive` and the full Rust suite. Build dist before running notes_check. Its three recovery launches move a tagged note with a file through Archive into Trash, restart, restore through Archive, restart, verify the file and tag, confirm permanent deletion, check the remaining count and recover the deleted tag. All 21 standard launches share a disposable profile. Never run destructive validation in the owner library.

See [the review record](ARCHIVE.md) for Edge coverage. Repeat with sample data at 760×520 and a large desktop size. Check that selecting a title does not check its box. Switch filters and pages, cancel deletion with Escape and verify focus. Test a mixed batch of notes and journal entries with different restore destinations. Confirm that typing DELETE is required to empty document Trash. Check names, colors and counts after restoring tags.

## Settings checks

Build dist first. Run the full frontend suite, including src/features/settings, and the native commands above. After the five appearance checks the last three notes_check launches exercise preference writes, storage reporting, minimizing, hiding, Show, Quit, restarting into a saved note, WebView2 spellcheck state, reset and a final restart on Home. These checks use disposable profiles only. See [Settings](SETTINGS.md) for limits.

From src-tauri with the Rust environment above, these additional commands explicitly test an isolated volatile registry key outside Windows startup and a single silent desktop reminder. Run the second only when a visible Windows notification is wanted. It expects a Shell display callback with notifications permitted and Windows accepting notifications. Do not bypass quiet mode.

```powershell
cargo test --locked startup_roundtrip -- --ignored
cargo run --locked --features custom-protocol --example notes_check -- reminder "local.cotidie.notescheck.reminder$PID"
```

To open a disposable profile in Explorer, use the optional folder check with a fresh identifier, e.g. `cargo run --locked --features custom-protocol --example notes_check -- folder local.cotidie.notescheck.folderDemo`. Verify the matching folder and close the Explorer window.

Repeat the browser review using only disposable samples. Test every category, changing the display name, scale endpoints, density and motion, rich text and keyboard scopes, all Home sections hidden, restoration, shortcut conflicts, cancellation and reset. Compare screenshots under docs/review/screenshots/settings. Use the Rust retention tests for time simulation and deletion. Never change the system clock or test purging against the owner's library.

## Search checks

From the root run `npm.cmd test -- src/features/search src/components/editor` and `node --expose-gc scripts/search-bench.mjs`. From src-tauri run `cargo test --locked encrypted_search_batch -- --ignored --nocapture` for a separate synthetic Windows DPAPI test. Neither benchmark needs an existing library. The standard notes_check sequence now includes two extra launches after the first note restart. They search an embedded filename, replace text, restart, check history and recent writing, and reopen through body search. Its final launch also checks reset. See [Search](SEARCH.md) for the review record and limitations.

## Phase 10 reliability checks

Read [Reliability](RELIABILITY.md) for workloads and limitations. Use the Rust environment at the top of this document. After the regular checks, build dist before starting the examples. Keep the normal app and older tray processes closed. Do not launch the production profile for destructive tests.

From the root, use the existing optional workspace-local playwright-core installation with Edge. If missing, install it locally with `npm.cmd install --prefix .tools --no-save playwright-core@1.66.0`. These scripts create a loopback Vite server and temporary browser. They use demonstration data only.

```powershell
node --expose-gc scripts/search-bench.mjs
node scripts/reliability.mjs --large
node scripts/reliability.mjs --editor
node scripts/reliability.mjs
foreach ($zone in 'America/Los_Angeles','Pacific/Kiritimati','Asia/Kolkata') {
  $env:TZ = $zone
  npm.cmd test -- src/features/journal/model.test.ts src/features/calendar/model.test.ts src/features/search/search.test.tsx src/features/settings/background.test.ts src/features/appearance/model.test.ts
}
```

In a fresh PowerShell session from src-tauri, run the following on Windows with WebView2. The ignored interruption test launches and kills its own disposable children. The large disk benchmark requires temporary disk space and took about 150 seconds. Both use unique test directories. The native test examples create separate local.cotidie.notescheck profiles. The profile timing loop intentionally shares a new profile across three launches.

```powershell
cargo test --locked interrupted -- --ignored --nocapture
cargo test --locked encrypted_library -- --ignored --nocapture
cargo test --locked encrypted_search_batch -- --ignored --nocapture
cargo test --locked startup_roundtrip -- --ignored
cargo run --locked --example window_check
cargo run --locked --features custom-protocol --example notes_check
cargo run --locked --features custom-protocol --example reliability_check
$id = "local.cotidie.notescheck.performance$PID"
1..3 | ForEach-Object { cargo run --locked --features custom-protocol --example notes_check -- profile $id }
```

The new example expects one owner in three simultaneous launches. It checks activation, shutdown handoff, retry after lock contention, forced termination, recovery, undo and redo, Journal date and Calendar, near-limit media and a second encrypted profile of 5,000 records. Test markers carry only phase names or numeric measurements. The normal executable accepts no test profile switch. The optional silent reminder from Settings checks requires Windows to allow delivery. Exit 5 indicates a reported failure and 6 indicates a missing display callback. Respect Windows quiet mode.

Rebuild with `npm.cmd run build:desktop` from the project root. Compare the exact path in `Launch cotidie.cmd` with the build output. Never change an application identifier to work around a startup or protection error.
