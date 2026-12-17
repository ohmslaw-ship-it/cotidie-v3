# Development handoff

## December 18, 2026 · Phase 6.5

Adaptive Atmosphere is implemented for owner review. Start with [Appearance and screenshots](APPEARANCE.md), [decisions](DECISIONS.md), [roadmap](ROADMAP.md) and [Windows checks](DEVELOPMENT.md). All three appearance choices are resolved. Archive and recovery remains next, pending approval. Reuse the Appearance section when expanding Settings. Retain the Design Overhaul & Refinement Pass followed by the Security & Privacy Pass.

The earlier foundation gate was superseded by owner approvals for Notes, Journal, Calendar and Tags. The shared Session owns writing and the catalog. Preserve its serialized operations, the protected graph, reversible deletion and [Tags recovery constraints](TAGS.md). Appearance owns no document content.

**Windows database format 6** adds only the optional appearance record. Close older builds, including tray instances, before launching. Older versions reject the upgraded schema. DPAPI still depends on the current Windows account. No independent password, key recovery or portable backup exists yet. Protect account keys and data. Browser edits and preferences are temporary.

## Verification record

43 Vitest tests, eight Rust tests, type checking, ESLint, Prettier, rustfmt, Clippy, frontend and Windows release builds, window checks and 13 isolated WebView2 launches passed. The standard launcher targets the refreshed unbundled build at `src-tauri/target/release/cotidie.exe`. No owner database was opened during verification.

Edge captures use isolated demonstration data. See [the review record](APPEARANCE.md) for simulated time, sizing, editor and transition checks and remaining native limitations. Owner visual review, physical scaled displays, assistive technologies, large encrypted libraries, concurrent process recovery and forced shutdown remain open.
