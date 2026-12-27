# Architecture

Windows hosts a Tauri 2 process with a WebView2 renderer. Vite assembles React, local Inter fonts, Lucide icons and Tailwind CSS. All release assets ship locally. Windows owns resize, minimize, maximize, restore and close through the [integrated caption](#windows-caption). The window-state plugin tracks position, size and maximization. The tray menu offers Show and Quit. Settings owns separate persistent minimize and close choices.

## Windows caption

[WindowControls](../src/components/layout/WindowControls.tsx) stays mounted beside startup, recovery and the shell, outside interface zoom. Its [repository](../src/repositories/caption.ts) exposes initialization, state and a fixed action enum. [Rust](../src-tauri/src/caption.rs) operates on the invoking window. The frontend supplies no HWND, coordinates or raw Windows messages. The window starts hidden with its final insets so a decoration change cannot overwrite saved dimensions before profile restoration.

WebView2 receives client input before the host. A non-painting child HWND answers native maximize hit tests above the webview. Its bounds use client width and window DPI, excluding Tauri's top resize margin when restored. It owns pointer capture until release or cancellation. The HTML button provides keyboard and assistive access. Resize, focus and changes to the device-pixel size of the target refresh state. A modal hides the target while browser controls are inert. Windows destroys the child with its parent.

Only unused header space can initiate a move. Motion begins the native HTCAPTION loop. A double click toggles the actual zoom state. Right-click opens the system menu. SC_CLOSE flows through WM_CLOSE, CloseRequested and the existing save, retry and tray decisions. The renderer has no new core or plugin permissions. See [tradeoffs](DECISIONS.md#phase-122c3--integrated-windows-title-bar).

## Ownership

- `src/main.tsx` initializes storage, restores appearance before revealing the native window, loads the workspace, displays startup errors with retry and catches rendering failures. Expose actionable error text at the native boundary without including personal content.
- `src/app` owns the persistent shell, hash routing and transient cross-feature interactions. Hashes contain route names and fixed recovery tabs only. `#/archive`, `#/archive/trash` and `#/archive/deleted-tags` share the Archive workspace and startup preference. The editor stores prompt context per journal entry. Unknown routes resolve to Home.
- `src/components/layout` assembles navigation and toolbar. `src/components/ui` holds reusable controls. `src/styles` contains semantic tokens and responsive rules. The [appearance engine](APPEARANCE.md) applies root theme tokens and shares the local minute clock. Landscape WebPs live in `src/assets/landscapes`.
- `src/features/home` separates date, ordering and activity calculations from rendering. Counts use creation times and local weeks starting on the configured weekday. `src/features/search` owns [Quick and Full Search](SEARCH.md). A disposable worker indexes full committed summaries, tags and file names. Rust checks revisions and decrypts bodies for attachment names in bounded batches. The URL contains only the route. Both histories share the protected preference queue.
- `src/types` describes the read model. `src/repositories/workspace.ts` initializes the workspace. `src/repositories/notes.ts` exposes typed list, read and save operations. Only browser development can import fixtures. Keep local interaction state with the component that uses it. Share data through typed props.
- `src-tauri/src` owns window integration and SQLite. The renderer supplies no paths or SQL. The main capability grants no general file, shell or plugin operations. The application command initializes the database in the app-local data directory.

## Persistence boundary

A transaction reads SQLite user_version, rejects newer versions and applies pending SQL in order. Each successful migration records its version and advances user_version in that transaction. Append migration files to the ordered Rust list. Test repeated startup, upgrade and failure paths before introducing content tables.

Migration 002 adds a strict notes table. A random UUID and integer revision identify each row. DPAPI separately protects two JSON payloads, the summary and document. Before migration 005 the summary held title, full extracted text, tags, notebook, folder, timestamps, favorite and lifecycle status. The document contains TipTap JSON including local media. Both payloads carry the ID and revision, checked on read. One insert or conditional update commits both. A stale revision cannot overwrite a newer record. Search runs on decrypted summaries in process memory. Opening a note loads its body on demand.

The React shell owns one shared writing Session and subscribes through useSyncExternalStore. The committed summaries feed Home, weekly counts, navigation and search. Each editor mount has separate TipTap history. Shared editor configuration, schema checks, serialization, plain text, media nodes, formatting and autosave live under `src/components/editor`. The Notes session supplies immutable snapshots and the repository callback. Tag normalization and enumeration live in `src/features/tags`.

Document switches, route changes and native exit wait for media imports and the serialized write queue. The native close handler dispatches a renderer event once the editor is ready. The renderer invokes finish_close after a successful flush. Rust checks the tray preference and hides or destroys the window. Tray Quit clears that preference first. Failure keeps the draft open. See [Notes](NOTES.md) for constraints and extension points.

## Journal

Migration 003 renames notes to documents without rewriting existing payloads. Older summaries lack the optional journal object and remain regular notes. An entry carries a validated YYYY-MM-DD date, optional prompt and dismissal flag. The existing list, read and conditional save commands handle both kinds. SQLite calendar_preferences holds one row for the first weekday and the latest manual Home prompt selection. Only the index and local refresh date are stored there.

Journal history filters committed active entries, orders by date and creation, and supplies calendar activity and neighbors. Local clock fields identify today. Calendar arithmetic and formatting use UTC fields on civil day keys so travel and daylight saving do not move a stored date. Search runs on decrypted summaries in memory. Notes and Journal use the same document renderer, metadata controls, serialized switching and close handler. See [Journal](JOURNAL.md).

## Calendar

The shell owns the session selection across route changes. Journal and Calendar share civil date calculations, label formatting, week layout and key navigation in src/components/ui/dates.ts. Calendar groups active Item references by date when the committed collection changes. A month reads 28–42 buckets including spillover and deduplicates in-month note IDs. The selected day sorts only its own cards, rendering 30 at a time per type. Existing serialization supplies plain text. Opening a document still validates it through Session and the repository. Startup failures use the workspace retry screen. Failed reads and creations use the shared action error dialog.

Migration 004 changes only migration metadata and user_version. The protected summary optionally carries calendarDate for ordinary notes. Rust validates civil dates and rejects notes carrying both journal metadata and an assignment. Earlier summaries deserialize with no assignment. There is no plaintext date index or per-cell database access. Initial decryption and memory use still scale with all summaries.

## Tags

Migration 005 supersedes the original summary-based tag storage described above. See [Tags](TAGS.md) for the protected graph, migration and recovery invariants. The startup repository receives documents and the catalog in a single transaction. The Session projects active names and supplies a shared color map. Editor tag creation and removal participate in the existing serialized save path. The separate change_tags command validates typed operations, document revisions and the catalog version before publishing changes. The development repository mirrors the operations in memory. Local state in TagWorkspace owns collection navigation and selection. Global search passes an opaque tag ID through React state without putting names or IDs in the URL.

## Archive and recovery

The [recovery implementation](ARCHIVE.md) extends the protected summary and tag graph. The startup snapshot also carries retention days from migration 007. Session publishes revision-checked patches only after commit. The shell receives the Session and non-content preferences without retaining the initial native document snapshot in props. The editor may open only active summaries. Archive reads extracted text from the same snapshot.

The native transition_documents command uses document primary keys, changes only summaries for reversible transitions and checks the saved body revision on subsequent reads. Purge removes rows and updates the catalog in one transaction. Deleted tag recovery and purge use change_tags. There is no second content store or plaintext lifecycle index.

## Settings and personalization

[Phase 8](SETTINGS.md) adds a validated registry and a serialized external store with React subscriptions. Migration 008 adds a revisioned DPAPI payload and a separate protected reminder watermark. The renderer loads presentation preferences alongside appearance before revealing the window. Native storage enforces an allowlist, type and size bounds and conditional updates. Calendar week changes commit alongside profile updates. Appearance and retention keep their existing rows. Native registration reads back the current executable's Windows Run value. No document data is part of the preference snapshot.

Automatic cleanup runs through Session. The native transaction checks the actual saved policy, elapsed time and the complete eligible set before invoking the shared purge implementation. No inferred event dates or new plaintext writing index.
