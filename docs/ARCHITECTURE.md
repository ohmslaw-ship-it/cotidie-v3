# Architecture

Windows hosts a Tauri 2 process with a WebView2 renderer. Vite assembles React, local Inter fonts, Lucide icons and Tailwind CSS. All release assets ship locally. The Windows frame owns resize, minimize, maximize, restore and close. The window-state plugin tracks position, size and maximization. The tray menu offers Show, session-only Close to tray and Quit.

## Ownership

- `src/main.tsx` initializes the workspace, displays startup errors with retry and catches rendering failures. Expose actionable error text at the native boundary without including personal content.
- `src/app` owns the persistent shell, hash routing and transient cross-feature interactions. Hashes contain route names only. Prompt context stays in memory. Unknown routes resolve to Home.
- `src/components/layout` assembles navigation and toolbar. `src/components/ui` holds reusable controls. `src/styles` contains semantic tokens and responsive rules. `src/assets/landscape.svg` can be replaced independently.
- `src/features/home` separates date, ordering and activity calculations from rendering. Counts use creation times and local Monday weeks. `src/features/search` matches the loaded titles, previews and tags. This is a limited preview search.
- `src/types` describes the read model. `src/repositories/workspace.ts` owns the renderer's native call and optional development fixture import. Keep local interaction state with the component that uses it. Share data through typed props.
- `src-tauri/src` owns window integration and SQLite. The renderer supplies no paths or SQL. The main capability grants no general file, shell or plugin operations. The application command initializes the database in the app-local data directory.

## Persistence boundary

A transaction reads SQLite user_version, rejects newer versions and applies pending SQL in order. Each successful migration records its version and advances user_version in that transaction. Append migration files to the ordered Rust list. Test repeated startup, upgrade and failure paths before introducing content tables.

Only migration metadata is stored. SQLite is unencrypted. Development fixtures are memory-only. Release uses empty collections. No editor, real content access, authentication, telemetry, cloud client or recovery mechanism exists. Before writing personal data, agree on protection, locking, key loss and recovery. Define save and close behavior together, including tray and Quit.
