# Settings & Personalization · Phase 8

## Phase 11 update

About reports the desktop package and WebView2 versions, build context and provisional publisher. Expand licenses in desktop builds to read local notices. Geometry recovery uses physical work areas on launch and tray activation. Windows startup remains opt-in and tied to the exact executable. Turn it off in the original copy before switching executables. See [installation and removal](PACKAGING.md).

## Phase 10 update

Launching a second updated copy requests restoration of the existing window. A failed Quit restores access to pending writing and cancels the Quit flag. Reset reports the failed step and completed steps. Correct the reported problem and repeat Reset. Cleanup, Windows registration, protected preferences and appearance are reconciled in that order. See [Reliability](RELIABILITY.md) for the isolated Windows checks and remaining OS limitations.

Open Settings in the sidebar, use the local profile button or press Ctrl+comma. Tab and Shift+Tab navigate the categories and controls. Enter or Space activates a button. Escape cancels a confirmation. Browser development is a temporary demonstration with no Windows storage, registration or desktop delivery. Reload discards it.

## Ownership and defaults

The [registry](../src/features/settings/model.ts) defines stable keys, allowed choices, ranges, defaults and category membership. The [store](../src/features/settings/store.ts) serializes changes and publishes a durable snapshot through React subscriptions. Use the [repository](../src/repositories/settings.ts) for native operations. The existing [atmosphere engine](../src/features/appearance/engine.ts) owns the palette, landscape and schedule. Session owns documents and retention. Its queue flushes pending writing and media before switches, cleanup and exit.

| Category           | Initial behavior                                                                                                                                                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| General            | No required name. Home starts first. Remember active documents and restore window geometry. Windows registration, minimize to tray and close to tray off. System dates and times. Mandatory save protection.                                                                                    |
| Appearance         | Adaptive, matching artwork and smooth transitions on. Quiet Sage for system light and Lunar Stillness for system dark. Scale 100%, comfortable density, system motion.                                                                                                                          |
| Editor & Writing   | Automatic, 16 px with normal line and paragraph spacing and comfortable width. Spell checking off, Markdown input rules on. Word count on, character count and reading time off. Toolbar always visible. Focus hides the sidebar and statistics and keeps formatting available. Untitled notes. |
| Journal & Calendar | Today with prompts. Existing first weekday or Monday. Current month, week numbers off and both activity indicators on.                                                                                                                                                                          |
| Home & Dashboard   | All six sections visible.                                                                                                                                                                                                                                                                       |
| Notifications      | Desktop delivery, sound and reminders off. Suggested local time 20:00.                                                                                                                                                                                                                          |
| Keyboard Shortcuts | Application bindings below. No OS-global registration.                                                                                                                                                                                                                                          |
| Data & Recovery    | Keep Trash indefinitely. No automatic tag purge.                                                                                                                                                                                                                                                |
| About              | Version from the desktop configuration, runtime, build and third-party license summary.                                                                                                                                                                                                         |

The display name is optional and limited to 48 characters. Apply saves the edited name. Other ordinary controls persist on change. Invalid stored fields fall back individually. Invalid binding sets revert together to avoid conflicts. A failed write leaves the previous snapshot active. Check permissions, available storage and other running instances before retrying. Appearance retains a separate Retry action. Changes to multiple preferences are serialized. A second process with stale personalization must reopen before saving.

## Storage and upgrades

[Migration 008](../src-tauri/migrations/008_settings.sql) runs in the existing SQLite migration transaction. It adds a singleton with a conditional revision, version 1 DPAPI payload and a separately protected reminder date. It adds a nullable last-check time to the existing recovery preference. Prior appearance JSON, weekday, prompt rotation, retention days, catalog, revisions and protected document bytes survive. No document body, title, tag or excerpt is copied into preferences. The optional local name, opaque navigation IDs and last workspace and month share the protected payload. Turning off document memory clears both document IDs. System week mode keeps the previous explicit weekday in the calendar row. Weekday writes and profile updates share a transaction.

Close older builds including tray processes first. Version 7 readers reject the upgraded database. An absent payload uses defaults. If Windows cannot unlock a record, the format is unknown or migration fails, preserve the library and resolve the account or version problem. The app does not rebuild the database. DPAPI requires the Windows account and its keys. There is no independent lock, key recovery or portable backup. SQLite structure, revision counts, appearance, week and retention settings, last cleanup check, window placement and OS registration are outside the protected payload. The provisional identifier remains `local.cotidie.foundation`.

Data & Recovery shows the actual app-local folder, approximate database length and the sum of its journal, WAL and shared-memory file lengths when present. Embedded files are counted once in the database. This is a snapshot, excluding caches and unrelated files. Open Data Folder passes only the resolved application directory to Explorer. Keep the database and its associated files together. Permanent deletion ends app recovery but historical bytes can survive in SQLite pages, backups or filesystem storage.

## Windows behavior

- Startup supports Home, Notes, Journal, Calendar and the last used workspace. A remembered active note is opened only for a Notes launch. Journal defaults to today and can reopen its last valid active entry with document memory on. Invalid or inactive destinations fall back to the collection or today. Opening Journal never creates an entry.
- The existing window-state plugin tracks native geometry. The preference gates restoration before the window appears. Minimize and close have separate switches. Without a tray, the app retains ordinary window behavior. Show restores the main window. Quit bypasses hiding, brings the window forward and requests a protected close. Failed saves keep the window accessible.
- Windows sign-in requires confirmation. The [native command](../src-tauri/src/settings.rs) reads and verifies the per-user Run value named for this identifier. It quotes the exact executable path and refuses to replace an unexpected command. Windows policy and Startup Apps can still prevent launching. Disable registration before moving the executable. No service, scheduled task, installer or updater is added.
- Dates support system locale, DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD or long English dates. Time uses system, 12-hour or 24-hour conventions. The [formatter](../src/components/ui/dates.ts) uses UTC fields for calendar dates and local clock fields for timestamps. Month headings, date tiles, relative labels and OS date pickers retain their specialized formats. The interface remains English.

## Presentation and writing

[Appearance](APPEARANCE.md) retains starts of 05:00, 10:00, 15:00 and 19:00. The greeting follows local time in every palette. Interface scale uses CSS zoom on the shell from 85% to 125% in steps of five, with a compensated shell height. It applies no device pixel ratio multiplier. Compact, comfortable and spacious use shared gap and padding tokens. Motion can follow the OS, reduce transitions or explicitly allow them. Smooth atmosphere transitions have their own switch.

Both editors and the read-only sample use shared writing tokens. Automatic uses Inter in Notes and the sample, and Source Serif 4 in Journal. Existing font choices still apply to both editors. Choose Inter sans-serif, Georgia with serif fallback or Consolas with monospace fallback, 12–28 px, line heights 1.35, 1.55 or 1.9, paragraph gaps of 0.25, 0.75 or 1.2 em and maximum widths 620, 1050, 1360 px or unrestricted. Available pane width limits each preset. These styles never rewrite TipTap JSON. The sample has no editor, Session, autosave or statistics. Word counts split body text on whitespace. Character counts use Unicode code points including spaces and paragraph breaks. Reading time rounds up at 200 words per minute.

Spell checking requests the WebView dictionary. Markdown shortcuts toggle TipTap input rules when opening the editor. Contextual formatting appears on selection or through the keyboard-accessible pin button. Exit Notes focus mode with its visible button or Escape. Current date titles are applied only on new note creation. Existing titles and duplicates retain their usual behavior.

Journal prompts can be hidden without rewriting their associations. Home visibility is independent for the greeting, actions, recent notes, journal highlights, reflection prompt and weekly activity. Empty Home links directly to personalization. Restoring the dashboard brings back all six. Calendar can reopen the last month on its first day. The selected day otherwise stays within the session. System week start uses the locale's first weekday with Monday fallback. Explicit weekdays from earlier builds are supported. Week 1 contains January 4, so a row belongs to the year of its fourth day. Hiding indicators leaves counts, writing and active-only navigation intact.

## Keyboard shortcuts

| Action            | Default        | Scope          |
| ----------------- | -------------- | -------------- |
| New note          | Ctrl+N         | Application    |
| New journal entry | Ctrl+Shift+N   | Application    |
| Find and replace  | Ctrl+F         | Active writing |
| Global search     | Ctrl+K         | Application    |
| Settings          | Ctrl+,         | Application    |
| Save              | Ctrl+S         | Active writing |
| Focus mode        | Ctrl+Shift+F   | Active note    |
| Toggle sidebar    | Ctrl+Backslash | Application    |

The sidebar starts expanded. At desktop widths, the header button or Ctrl+Backslash saves the choice in the protected profile. At 1120 effective pixels or less, either control opens or closes a temporary overlay. Widening the window restores the saved choice. Reset Appearance or all preferences to restore expanded mode. The old Ctrl+B binding migrates automatically, leaving Bold and Ctrl+Shift+B for Quote available in the editors.

Search the [registry](../src/features/settings/shortcuts.ts), activate the current binding, press a supported combination and choose Assign. Clear a conflicting action first or choose another key. Clear, restore an individual binding or confirm restoring all shortcuts. Dialog dismissal, Escape and editing keys remain available. Composition and open dialogs suppress application shortcuts. The recorder accepts a conservative subset of Ctrl combinations. Some browser or OS shortcuts may be intercepted before delivery. Global search opens Quick Search. Find and replace applies to the active Notes or Journal body. See [Search](SEARCH.md).

### Search and recent documents

General enables Remember recent searches by default. Keep up to ten submitted queries or queries used to open results. Turn it off to clear and stop recording. Clear search history and Clear recent documents are independent. Remember last opened document also governs the last five active documents shown in Quick Search. Turning it off clears both startup IDs and that list. Resetting General or all settings clears both histories. These changes leave writing intact.

Phase 09 extends the same protected preference payload in schema 8, including the new Find binding. Old shortcut sets gain Ctrl+F. Prior builds can drop the additions and revert bindings on write. Use the current build. Browser preview retains these choices only until reload.

## Reminders

Both desktop notifications and daily invitations require opt-in. The existing minute clock also reacts to focus, resume, visibility and timezone changes. The app checks the current local day and allows less than one hour of same-day catch-up after sleep or restart. Windows rechecks both switches, time and local day. A transaction claims a protected day before delivery. Repeated hours, restarts, simultaneous processes and backward date changes cannot repeat a claimed day. A forward clock error can suppress reminders until the date catches up.

The [native notifier](../src-tauri/src/reminder.rs) uses the Windows Shell notification area and requests silence unless sound is enabled. Only a neutral invitation is passed to the OS. Windows controls visibility and sound. A blocked or failed attempt consumes that day to avoid repeated interruptions. The bell reports an observed display callback in this session. Where Windows delivers the click callback, the window opens Journal without creating writing. The app must be running, in the foreground or in the tray. A suspended WebView may defer checks. **No delivery after Quit.**

## Retention and reset

Choosing 30, 60 or 90 days opens a preview. Confirming permanently removes the listed count now and authorizes future expiry. Type DELETE if the impact includes all document Trash or ten or more records. Cancel leaves the policy unchanged. Never stops cleanup immediately. Deleted tags remain recoverable. Purge prunes only the links to removed documents.

Windows checks on startup and a local day change. [Native retention](../src-tauri/src/notes/recovery/retention.rs) locks the write transaction, reads the actual policy, decrypts summaries and matches the complete set of IDs, revisions and positive deletion timestamps at least the chosen number of 24-hour periods old. Unknown dates and future dates do not qualify. Changes since the preview or catalog conflicts roll back the transaction. The existing purge routine checks each row again. No separate purge service or polling loop runs. A missing prior check, backward clock or gap over seven days pauses scheduled deletion. Check the system clock and use Review and resume cleanup. The system clock remains a trust dependency.

Reset controls cover scale, font size, schedule, bindings, categories and all supported preferences. Reset all disables cleanup first, removes this copy's startup registration, resets the profile and weekday, and restores atmosphere defaults. These operations span Windows and SQLite and can partially succeed. A failure is reported. Reopen and verify the affected settings. No reset purges documents, tags, media or formatting. Migration records, reminder deduplication and the daily prompt rotation are retained.

## Review

The [12 screenshots](review/screenshots/settings/) show the React interface in Edge with temporary examples across four themes. They exclude Windows controls. Compare the [editor preview](review/screenshots/settings/editor-writing-preview.png), [shortcut conflict](review/screenshots/settings/shortcut-conflict.png) and [retention confirmation](review/screenshots/settings/retention-impact-confirmation.png). The latter shows the genuine zero-impact state. The Home comparison retained the text-only wordmark and existing dashboard composition.

See [development checks](DEVELOPMENT.md). Vitest covers validation, failed and serialized writes, resets, presentation, preview isolation, statistics, dashboard visibility, shortcut scope, civil dates, reminders and existing protected save behavior. Rust covers the v7 upgrade, protected preferences, rollback, reminder claims, retention consent, exact impact, stale policy, archive preservation, clock guards and the shared tag and purge logic.

Edge automation exercised all categories, the greeting, date choices, themes, writing presentation, Markdown rules off, bold, focus mode, Home restoration, shortcuts and conflicts, retention cancellation and reset with writing intact. At 125% scale and spacious density it checked all workspaces at 760×520, 1024×640 and 1366×768. Small windows can require scrolling. Separate Windows checks covered geometry, tray actions, saved startup destination, writing and preferences across restarts, reset and storage reporting. A disposable native check opened the expected Explorer data directory and closed its test window. Windows reported a silent reminder displayed. A volatile registry test used a disposable key outside the real Run location.

Remaining review includes a real Windows sign-in, dictionary suggestions, notification clicks and sound, actual sleep and travel, Explorer tray interaction, physical DPI and multiple monitors, screen readers, simultaneous editing and large protected collections. Profile-wide reset is not atomic across OS state and the database. Keep these constraints in the Phase 13 privacy review. No changes were made to the owner's library.
