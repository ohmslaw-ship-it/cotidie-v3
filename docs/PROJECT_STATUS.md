# Development handoff

## December 15, 2026 · Phase 6

Tags and organization is implemented for owner review. Start with [Tags](TAGS.md), [decisions](DECISIONS.md), [roadmap](ROADMAP.md) and [Windows checks](DEVELOPMENT.md). The old foundation gate was superseded by approvals for Notes, Journal, Calendar and Tags. The protection choice is Windows user-scoped DPAPI. No personal database was used for this phase’s verification.

The Windows database format is now version 5. Keep older builds closed before first launch. No independent password, key recovery or portable backup exists yet. Preserve user data and the Windows account keys. Browser edits are temporary.

The shared Session owns committed documents and the catalog. Use its serialized operations for lifecycle and tag changes. Native commands live in src-tauri/src/notes/tags.rs. Read the migration and recovery constraints before adding permanent document deletion.

The next proposed phase is **Archive and recovery**, pending approval. Keep tag recovery intact. Future nesting and smart collections are planned options. No additional Tags product decisions are pending. Earlier appearance, distribution, backup and password questions remain outside this phase.

Outstanding verification includes owner visual review, real assistive technologies, scaled 4K, large encrypted libraries, concurrent process recovery and forced shutdown. Keep the final design and security passes separate and regression test and rebuild any affected releases.

## Verification record

The final checks passed with 23 Vitest tests, 6 Rust tests, strict type checking, ESLint, Prettier, rustfmt and Clippy. Edge covered the grid, untagged table and selected collection at widths 760, 1024, 1121, 1366, 1672 and 1920. The model test used 10,000 synthetic tags and documents. The Windows window suite and all eight isolated WebView2 writing phases passed, including a mixed assignment and restart.

The previous executable was running during the build. An optimized unbundled build succeeded at `src-tauri/target/tags/release/cotidie.exe` using a separate Cargo target directory. The default launcher still points to the previous build until a normal rebuild. Exit the older process, including its tray instance, before launching the Tags build. The new executable was not run against the owner’s database.
