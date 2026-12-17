# Development handoff

## December 18, 2026 · Phase 7

[Archive & Recovery](ARCHIVE.md) is implemented for owner review. The sidebar label remains Archive. See the [screenshots](review/screenshots/archive/), [decision log](DECISIONS.md), [roadmap](ROADMAP.md) and [Windows checks](DEVELOPMENT.md). Phase 8 Settings and personalization awaits approval. Keep the Phase 12 comprehensive design overhaul before the Phase 13 security and privacy pass.

The early foundation gate was superseded by the approved writing and organization phases. Keep the shared Session, serialized saves, DPAPI summaries and protected tag graph. Preserve previous-state restoration, multiple journal entries per date and active-only Calendar navigation. Home weekly activity includes archived creations. No Phase 7 product questions remain.

**Windows database format 7** adds retention days and allows protected lifecycle metadata. Close older builds, including tray instances, before running the new executable. Older readers reject this schema. Legacy documents may lack event timestamps and previous-state data. No automatic cleanup runs. Reuse the retention calculation and Appearance section in Phase 8. Require explicit consent with an impact preview before applying any retention policy.

DPAPI depends on the signed-in Windows account. There is no independent password, key recovery or portable backup yet. Permanent deletion ends in-app recovery. Historical bytes may remain on disk or in backups. Browser edits and preferences are temporary.

## Verification record

49 Vitest tests and 13 Rust tests passed. Type checking, ESLint, Prettier, rustfmt, Clippy, frontend and Windows release builds, window checks, 16 isolated WebView2 launches and Edge recovery checks passed. The standard launcher targets the refreshed unbundled build at `src-tauri/target/release/cotidie.exe`. Verification used disposable profiles and demonstration data. The owner database was not opened.

Review [coverage and limitations](ARCHIVE.md) before release. Owner visual review, assistive technologies, physical scaled displays, forced shutdown, concurrent native sessions and large encrypted libraries remain open.
