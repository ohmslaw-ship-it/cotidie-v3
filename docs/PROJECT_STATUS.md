# Development handoff

## Phase 12.2D.1 · Wild Plum

The owner approved the integrated Windows caption. [Wild Plum](APPEARANCE.md#wild-plum--phase-122d1) is ready for visual review. Stop here before 12.2D.2. See `.tools/12.2D.1/review/` for native theme captures, a motion recording, responsive checks and deterministic comparisons with the approved HTML. The [roadmap](ROADMAP.md) retains the Settings preference, final refinements, security audit and repository checkpoint.

## Historical checkpoint · Phase 12.2C.3 · Integrated Windows title bar

The owner approved 12.2A through 12.2C.2. The [integrated Windows caption](APPEARANCE.md#integrated-windows-title-bar--phase-122c3) is ready for owner review. Stop here. See the [roadmap](ROADMAP.md#final-visual-refinement-checklist) for deferred refinements and the final security audit.

105 frontend and 25 default Rust tests passed. The Windows geometry and tray check, 21 disposable WebView2 launches, reliability suite, browser preview, simulated scaling and unbundled Windows build passed. Native screenshots and review sheets are in `.tools/12.2C.3/review/`. See the [manual checks](APPEARANCE.md#remaining-manual-checks) for platform limits.

## Historical checkpoint · Phase 12.2B · Atmospheric Background Integration

The owner approved the design foundation. The [shared atmospheric background](APPEARANCE.md#atmospheric-background-integration--phase-122b) is ready for review. Stop before 12.2C. The remaining design passes precede the Phase 13 Security and Privacy Audit and the [repository checkpoint](ROADMAP.md).

## Historical checkpoint · December 22, 2026 · Phase 11

[Windows packaging](PACKAGING.md) is ready for owner review. The private 0.1.0 x64 NSIS installer uses per-user installation and preserves data. Keep schema 8, `local.cotidie.foundation` and account-scoped DPAPI. Quit all copies before upgrades. Use [the build instructions](DEVELOPMENT.md#phase-11-packaging). Signing and automatic updates are inactive.

88 frontend and 24 default Rust tests passed. Actual synthetic-identity installs on Windows 11 covered upgrades, running-process refusal, preservation, reinstall and downgrade refusal. See the [installed screenshots](review/screenshots/packaging/) and the test matrix for limits. The production profile was never opened. Windows 10, physical display changes, distribution rights and other release checks remain open.

Stop before Phase 12 Comprehensive Design Overhaul & Refinement pending explicit owner approval. Phase 13 Security & Privacy Pass and the mandatory final repository decision follow in that order. No public distribution decision has been made.

## Historical checkpoint · December 21, 2026 · Phase 10

[Cross-module integration and reliability](RELIABILITY.md) is implemented for owner review. Stop here pending Phase 11 approval. Packaging, Phase 12 design refinement and Phase 13 security and privacy remain in that order. Keep all development materials through the mandatory post-Phase 13 disposition review.

Close older versions including tray instances before upgrading. The application identifier, local folder, account-scoped DPAPI and schema 8 are unchanged. Updated Windows builds elect a single owner. Session now bounds autosave scheduling, waits for ordered imports and protects recovery after failed Quit. Render retries retain the draft. Worker failure recovery is bounded. Large collections use pages. Independent tabs are deferred because the editor, active draft, media and history have one owner.

87 frontend and 21 default Rust tests passed. Four explicit Rust runs, 21 standard WebView2 launches, nine additional owning launches, geometry, activation, failure injection, the silent notification callback and both builds passed. The launcher still points at the refreshed unbundled executable. The 50,000-record encrypted disk test took 12.18 s to unlock summaries. The full native UI used up to 5,000 protected records. Synthetic 50,000-row query p95 was 63.29 ms. Forced termination lost an uncommitted title while retaining the committed body. See [measurements and limits](RELIABILITY.md#measurements) and [reproduction instructions](DEVELOPMENT.md#phase-10-reliability-checks). No owner library was opened.

## Historical checkpoint · December 20, 2026 · Phase 09

[Global Search Refinement](SEARCH.md) is implemented for owner review. See the [screenshots](review/screenshots/search/), [decisions](DECISIONS.md), [roadmap](ROADMAP.md) and [Windows checks](DEVELOPMENT.md). Stop before Phase 10 Cross-module Integration & Reliability until owner approval. Keep the comprehensive design review in Phase 12 before Phase 13 security and privacy. The mandatory post-Phase 13 repository disposition plan is recorded. No cleanup or visibility changes now.

**Windows database version 8 remains current.** No migration or identifier change. Keep the revisioned DPAPI preference payload, shared Session, protected summaries and tag graph. Older settings gain empty histories and Ctrl+F. Use the current build to preserve these fields. Global search uses saved snapshots in a disposable worker plus native attachment reads. Find uses the active editor. No persistent search index. Historical query text can be sensitive even after a document is removed. Review account protection and memory limitations in [Search](SEARCH.md).

75 frontend tests and 20 Rust tests passed, plus a separate 1,000-row encrypted benchmark, native window checks and 21 isolated WebView2 launches. Formatting, lint, type checks, Clippy, frontend production and Windows release builds passed. Launch cotidie.cmd points to the rebuilt src-tauri/target/release/cotidie.exe. Only temporary browser data and disposable native profiles were used. Synthetic 50,000-document query p95 measured 53 ms. Large on-disk encrypted libraries, native concurrency, forced shutdown, physical displays and assistive technology still require review. No outstanding Phase 09 product questions.

## Historical checkpoint · December 19, 2026 · Phase 8

[Settings & Personalization](SETTINGS.md) is implemented for owner review. See the [screenshots](review/screenshots/settings/), [decisions](DECISIONS.md), [roadmap](ROADMAP.md) and [Windows checks](DEVELOPMENT.md). Stop here. Phase 9 Global Search Refinement requires owner approval. Phase 12 remains the comprehensive design review, followed by Phase 13 security and privacy.

**Windows database version 8** preserves existing content bytes, appearance, calendar and retention preferences. Close all older instances including the tray before upgrading. Older versions reject this schema. Maintain the provisional identifier and user-scoped DPAPI protection. Personalization is revisioned and protected. Do not reset a database after a protection or migration error. There is no independent password, recovery key or portable backup yet.

Keep Session serialization, always-on save protection, active-only navigation, multiple journal entries per day and the protected tag graph. New settings use the registry and existing specialist stores. Windows startup requires confirmation. Notifications and automatic cleanup start off. Reminders require the app to be running. Trash cleanup requires explicit review, rechecks policy inside the transaction and pauses for large clock gaps. Never run destructive checks against the owner library.

59 Vitest tests and 19 Rust tests passed, plus the separate volatile registry test. Native validation included the window checks, 19 isolated WebView2 launches, a silent reminder and the Explorer folder action. Type checking, lint, formatting, Clippy and the Windows release build passed. The unbundled launcher targets src-tauri/target/release/cotidie.exe. Verification used disposable records and profiles. See the [review record](SETTINGS.md#review) for test scope and outstanding hardware and OS checks. No new product questions are pending.

## Historical checkpoint · December 18, 2026 · Phase 7

[Archive & Recovery](ARCHIVE.md) is implemented for owner review. The sidebar label remains Archive. See the [screenshots](review/screenshots/archive/), [decision log](DECISIONS.md), [roadmap](ROADMAP.md) and [Windows checks](DEVELOPMENT.md). Phase 8 Settings and personalization awaits approval. Keep the Phase 12 comprehensive design overhaul before the Phase 13 security and privacy pass.

The early foundation gate was superseded by the approved writing and organization phases. Keep the shared Session, serialized saves, DPAPI summaries and protected tag graph. Preserve previous-state restoration, multiple journal entries per date and active-only Calendar navigation. Home weekly activity includes archived creations. No Phase 7 product questions remain.

**Windows database format 7** adds retention days and allows protected lifecycle metadata. Close older builds, including tray instances, before running the new executable. Older readers reject this schema. Legacy documents may lack event timestamps and previous-state data. No automatic cleanup runs. Reuse the retention calculation and Appearance section in Phase 8. Require explicit consent with an impact preview before applying any retention policy.

DPAPI depends on the signed-in Windows account. There is no independent password, key recovery or portable backup yet. Permanent deletion ends in-app recovery. Historical bytes may remain on disk or in backups. Browser edits and preferences are temporary.

## Verification record

49 Vitest tests and 13 Rust tests passed. Type checking, ESLint, Prettier, rustfmt, Clippy, frontend and Windows release builds, window checks, 16 isolated WebView2 launches and Edge recovery checks passed. The standard launcher targets the refreshed unbundled build at `src-tauri/target/release/cotidie.exe`. Verification used disposable profiles and demonstration data. The owner database was not opened.

Review [coverage and limitations](ARCHIVE.md) before release. Owner visual review, assistive technologies, physical scaled displays, forced shutdown, concurrent native sessions and large encrypted libraries remain open.
