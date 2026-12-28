# Decision log

## Confirmed by the owner

- SQLite only. No mirrored Markdown directory or sync conflicts.
- The initial release requires protection for personal writing. The foundation stored only migration metadata.
- Offer close to tray. The foundation uses a session-only tray checkbox with ordinary exit by default. Persist the preference when Settings exists.
- Plan for a future commercial product. The local identifier `local.cotidie.foundation` is provisional. Choose a publisher-controlled identifier and migration path before distributing builds. Review licensing, signing, updates and installer assets first. The Windows generic application icon is a temporary OS resource for the executable and tray.

## Foundation engineering choices (historical)

- Keep browser preview and desktop development on separate loopback ports with independent Vite caches. Use an exact release path in the Windows launcher to avoid resolving a different installed copy. Allow normal window operation if tray creation fails.

- Tauri 2 uses installed WebView2 and keeps native capabilities narrow. Windows decorations preserve native controls, resizing and DPI handling. They add a standard title bar above the design.
- React, strict TypeScript, Vite, Tailwind 4, local Inter, Lucide and Vitest fit the spec. CSS handles precise desktop geometry. Hash navigation needs no server fallback or routing package for seven flat destinations.
- Rust and bundled SQLite via rusqlite keep SQL out of renderer components. Revisit the SQLite build before protected storage. No content schema has been committed.
- Defer TipTap until the editor model is approved. Defer Zustand until shared state warrants it. Current state is small and component-owned.
- The light theme and Monday week start are review defaults. Development data is visibly labeled. Release shows empty lists. No false unread dot is drawn.

## Notes • December 15, 2026

The owner approved Notes and its shared infrastructure. The later Journal request authorized the next phase.

- Use Windows user-scoped DPAPI, with no separate password and no in-app recovery after account key loss. The SQLite file contains protected payloads and visible structural metadata. See [Notes](NOTES.md).
- Use TipTap 3 rich text with JSON documents. It supplies the ProseMirror schema, commands, keyboard bindings and history required by Notes and future Journal work. Consider a dedicated Markdown mode later.
- Include embedded images and files now. Store media inside the protected document for transactional copying and restoration. Bound sizes to limit memory use and repeated serialization.
- Include tags, notebooks and folders. The review implementation uses names on each note and one folder level per notebook. Tags are shared through normalized names. A future catalog can migrate these values without changing editor documents.
- Delete moves to recoverable Trash. No permanent purge is enabled. Focus mode ships now. Plan multiple tabs for a future phase.
- Preserve the existing shell and text-only wordmark. Use a local check indicator and no cloud icon.

## Journal • December 15, 2026

- The owner approved multiple entries per day, a stable daily Home prompt until refreshed and dismissal per entry until restored. Titles are optional with a date fallback.
- Keep a local calendar date independent of creation and modification. Order by date, then creation time, then ID. Previous moves older. Weekly totals continue using active creation times. The calendar and Home use the same configurable first weekday.
- Reuse the shared protected document store and editing session. Keep journal metadata inside the protected summary. Store only week start and a Home refresh day and prompt index in the preferences table. The entry keeps the actual prompt text so historical context survives changes to the collection.
- Plan reminders, streaks, an independent password and multiple journals for later. No decision on mood tracking. Backup and recovery design, appearance timing and commercial distribution details remain open.

## Calendar • December 15, 2026

- The owner chose explicit journal dates including future dates, multiple entries per day, and session-only Calendar selection. Start each session on today.
- Show active notes on their latest local modification day and optionally on one assigned date. Merge coincident dates. Count both distinct writing days but only one note per month. No edit history is inferred. Home continues to count active creations by local week.
- Creating a note from a day other than today sets its optional assignment. Ordinary creation leaves it unset. Keep the true timestamps. Assignment changes use the existing metadata save path.
- Exclude Archive and Trash. Plan an optional archive filter, yearly overview and heatmap later.
- Migration 004 advances the format version because earlier readers reject unknown protected fields. Keep dates inside DPAPI summaries and aggregate the existing active read model in memory. See [Calendar](CALENDAR.md).

## Tags and organization • December 15, 2026

The owner approved shared case-insensitive names with preserved capitalization, optional descriptions, a curated palette, and visibility of archived-only tags with zero active items. Provide tag recovery immediately. Preserve the existing coexistence of tags, notebooks and folders. Leave room for nesting and saved smart collections later.

- Migration 005 moves legacy names to a versioned DPAPI catalog with unique document links. A protected graph keeps document relationships private. The tradeoff is a whole-catalog write on a tag change. See [Tags](TAGS.md).
- Delete retains the original links and reserves the name until restoration. Merge consumes the source permanently after explicit confirmation. Both apply across lifecycle states. Bulk selection applies only to visible active documents on the current page.
- Use the latest active associated modification for Recently used. Migrated tags receive their catalog creation time. Organization outside the editor leaves writing timestamps alone.

## Adaptive Atmosphere · December 18, 2026

The owner chose Adaptive Atmosphere by default, a landscape matching the fixed theme and a slightly slower scheduled transition into Lunar Stillness. The greeting and date always follow local time. The phase supersedes the earlier light-only default. All three product questions are resolved.

- Preserve existing workspace structure, Inter typography and text wordmark. Use the approved palettes and local landscapes with contrast adjustments. See [Appearance](APPEARANCE.md).
- Keep preferences and the resolved theme separate. SQLite migration 006 adds one optional non-personal settings row. Keep DPAPI, protected writing and catalog operations unchanged.
- Reuse the appearance section in Phase 8. Keep the design pass and subsequent security pass separate.

## Archive and recovery · December 18, 2026

The owner approved Phase 7, restoration to the previous state and retention infrastructure now with the opt-in interface in Phase 8. The existing Calendar exclusion and multiple journal entries per date remain in force.

- [Archive & Recovery](ARCHIVE.md) supersedes the early Notes deletion policy. Documents must enter Trash before confirmed permanent removal. Deleted tag names remain reserved. Resolve an existing collision by choosing a new name during recovery.
- Keep lifecycle state and body revision inside DPAPI summaries. Version 7 adds the non-personal retention preference without changing existing payloads. Legacy Trash falls back to active when the prior state is unknown. Do not fabricate dates.
- Home weekly creation history now includes Archive and excludes Trash. Active lists, favorite shortcuts, ordinary search, Calendar and tag usage counts continue to exclude both.
- Keep all recoverable items indefinitely. Require typed confirmation when emptying document Trash or permanently removing at least ten items. Defer any automatic deletion until explicit opt-in support exists.

## Settings and personalization · December 19, 2026

The owner approved Phase 8. [Settings](SETTINGS.md) supersedes session-only tray behavior and the earlier indefinite-only Trash interface. Use a single registry for the new choices. Retain the existing appearance, week-start and retention records. Protect personalization and the last reminder day with account-scoped DPAPI. Keep the application identifier and database path.

- Restore only active writing in the requested workspace. Use presentation tokens and a static preview. Autosave, revision checks and save-before-close stay mandatory.
- Use a verified per-user Windows Run registration only after confirmation. Keep Show and Quit available. No background service, global hotkey or automatic update check.
- Daily reminders require both switches. Reserve the local day before asking Windows to show neutral text. Prefer missing a blocked reminder to repeatedly sending one.
- Automatic document cleanup requires confirmation of current impact and future expiry. Recheck policy, revisions, dates and links in the deletion transaction. Pause on backward time or a gap over seven days. Require renewed review after a long absence. Reset all disables cleanup first.
- The next phase requires separate owner approval. Keep the comprehensive design pass before the security and privacy pass.

## Global Search Refinement · December 20, 2026

The owner authorized Phase 09. Keep a single worker index in memory using complete protected summary text and active tag projections. Read file names in revision-checked Rust batches. See [Search](SEARCH.md) for measured costs. Avoid persistent plaintext indexing, query URLs, external processing and usage tracking. Search saved writing globally and the live document in Find. Explicit Archive access opens read-only recovery details. Preserve Session navigation, save, body revision and lifecycle checks.

Extend schema 8's version 1 protected personalization record with ten opt-out searches, five recent active IDs governed by document memory, and customizable Ctrl+F. General and full resets clear both histories. Preserve prior valid shortcut choices. Use temporary decorations and reverse-order replacements with first-character marks and grouped undo. Require confirmation at ten replacements. Phase 10 needs owner approval.

## Cross-module integration and reliability · December 21, 2026

The owner approved Phase 10 and required single-instance Windows operation. Use a main-thread Win32 mutex and an auto-reset activation event scoped to the configured local profile before Tauri startup. Keep independent revision checks, catalog validation, immediate transactions and conditional preferences. Retain schema 8 and the existing account-scoped DPAPI model. No plaintext recovery, new storage architecture or frontend permissions. See [Reliability](RELIABILITY.md).

Keep a single editing Session. Bound idle and continuous autosave scheduling, serialize media, retry explicitly and keep pending drafts through rendering failures. Never promise that a forced termination saves pending writing. Reset reports completed steps in safe order. Search gets one automatic worker restart before local fallback. Page long lists and reject excessive replacements before changing any text.

Defer document tabs. Per-document editor state, media ownership, undo, Find and lifecycle invalidation need a separate design and memory budget. Keep Markdown mode and unrelated product features deferred. Stop for owner review before Phase 11. Preserve the Phase 12 and Phase 13 sequence and the final repository mandate. No cleanup during Phase 10.

## Production polish and packaging · December 22, 2026

The owner authorized private technical preparation for Windows 10 and 11 x64. Use [current-user NSIS](PACKAGING.md), provisional lowercase cotidie publisher metadata, Evergreen WebView2 and the existing identifier, keys and schema. Use in-place upgrades with running-file refusal. Keep data on uninstall. Defer complete removal until ownership and path safety can be guaranteed. Rehearse an identifier change only with synthetic profiles. Keep signing optional for private builds and updates disabled.

The application may remain private. Defer studio, sole proprietorship or company registration, trademarks, domains, permanent publisher and copyright ownership, certificate purchases, Store accounts, listing and identity, website, pricing, subscriptions, payment processing, monetization, production update services and all public distribution until the owner decides after evaluating the finished product. Preserve closed-source options. No new public license, irreversible repository work or business commitments.

## Phase 12.2A · Design Foundation

Use the approved living shell and [shared design tokens](APPEARANCE.md) within existing layouts. Keep all four theme IDs, schedules, local landscapes and the text-only wordmark. The previous settings store recorded Sans-serif even when left at its default. Preserve every stored writing choice. Automatic uses Inter in Notes and Source Serif 4 in Journal for new or reset preferences. Keep the existing size and spacing controls and stored documents intact. Stop before 12.2B.

## Phase 12.2B · Atmospheric Background Integration

The owner approved 12.2A and authorized the [shared background](APPEARANCE.md#atmospheric-background-integration--phase-122b). Use the four branch-free artworks at their native proportions. Lossless WebP preserves the source pixels and the existing offline packaging checks. Keep one shell layer independent of navigation and scrolling. The stored artwork switch now applies to all workspaces. Keep editors opaque, preserve the approved schedule and bound crossfades to two scenes. Leave native chrome, sidebar structure, Wild Plum and dashboard design for later phases. Stop before 12.2C.

## Phase 12.2C.1 · Sidebar structure, styling and navigation

The owner approved 12.2A and 12.2B. Follow the [expanded living shell](APPEARANCE.md#sidebar--phase-122c1) and keep the existing workspace model. Notebooks reveals the Notes filter. Favorites applies Full Search’s active favorites filter. Pinned pages through those same active notes and journal entries as direct shortcuts, with Add Favorite beside the caption. No independent pins or notebook catalog are stored.

Quick Search moves to the sidebar with a toolbar fallback when hidden. The footer opens Settings or its Appearance category. Archive and Trash share recovery. Only fixed tab names enter hash history. Keep group state local, preserve the existing narrow layout and keyboard toggle, and stop for review before 12.2C.2.

## Phase 12.2C.2 · Sidebar collapse, responsive behavior and persistence

The owner approved the expanded sidebar. Keep both widths in one mounted shell and use the existing protected version 1 profile for the desktop choice. Derive the rail at constrained widths from interface scale and viewport size. Opening the sidebar there temporarily overlays the workspace. Both states share active favorites and the existing Full Search filter. Preserve local group choices and keep any future artwork within spare height.

Tiptap binds Ctrl+Shift+B to block quotes and Ctrl+B to Bold. Use Ctrl+Backslash for the application shortcut. Upgrade the legacy Ctrl+B sidebar assignment during normalization. Preserve custom and cleared bindings. Stop for owner review before 12.2C.3.

## Phase 12.2C.3 · Integrated Windows title bar

The owner approved 12.2C.2. Use the existing landscape and toolbar for the [Windows caption](APPEARANCE.md#integrated-windows-title-bar--phase-122c3). Keep the text wordmark, 68px rail, content offsets and appearance engine. The browser retains its own frame.

Tauri 2.13.1 exposes [titleBarStyle](https://v2.tauri.app/reference/config/#titlebarstyle) on macOS. The standard Windows caption reserves a separate row. Microsoft's [WebView2 overlay](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2experimentalwindowcontrolsoverlay?view=webview2-1.0.4438-prerelease) is experimental and absent from the locked stable bindings. Avoid a prerelease runtime, a second windowing framework and global input hooks.

Use Tauri's resizable undecorated window with native shadow. Tao retains the Win32 system menu, sizing frame, maximize and minimize styles and monitor work-area handling. Draw accessible controls with the existing theme tokens. A transparent native input target supplies [HTMAXBUTTON for Snap Layouts](https://learn.microsoft.com/en-us/windows/apps/desktop/modernize/apply-snap-layout-menu) above WebView2. Route window commands through the original HWND and the existing guarded close path. Fall back to standard Windows decorations when forced colors are active at launch or target creation fails. No new crates, capability grants, persisted fields or installer changes. Stop here for review.

## Phase 12.2D.1 · Wild Plum botanical sidebar integration

The owner approved the integrated caption. Port the [approved SVG and choreography](APPEARANCE.md#wild-plum--phase-122d1) directly from the local HTML prototype. Keep the existing 246px sidebar, 68px rail, caption, landscape and footer. Give navigation all the height it needs before drawing the branch. Use the reference opening, a short fade within the existing collapse and a three-second runtime replay cooldown.

Resolve all four palettes and blossom openness through the existing appearance engine. Keep growth and theme interpolation independent and stop drawing at rest. Reduced motion takes effect immediately. Reserve the internal Animated, Static and Off modes for future Settings work without persisting anything. Stop for visual review before breeze or workspace changes.

## Phase 12.2D.2 · Wild Plum occasional breeze

The owner approved the illustration and bloom. Keep their geometry and timing intact. Apply the [approved theme profiles](APPEARANCE.md#wild-plum-occasional-breeze--phase-122d2) to the existing SVG and wait for a full randomized interval even on first use. Settle over 180ms for writing or theme changes. Restore the original coordinates immediately when hidden, blocked or motion is disabled. Keep activity detection content-free and review triggers external. Stop for visual review before customization or other design changes.

## Phase 12.2D.2b · Wild Plum Natural breeze

The owner accepted the breeze behavior and chose [Natural](APPEARANCE.md#natural-breeze--phase-122d2b) for greater visibility at desktop scale. Use only variant 2 of the comparison studio. Apply its multiplier once to each existing theme power. Keep the illustration, bloom, schedule and interruption rules intact. Stop for review without adding controls.

## Phase 12.2D.2c · Wild Plum breeze scheduling

The owner approved Natural on desktop and found the waits too long. Allow one 6–10 second wait after the initial startup bloom. Discard interrupted waits and draw a fresh [regular theme interval](APPEARANCE.md#breeze-scheduling--phase-122d2c) when eligible again. Keep all motion and suppression rules unchanged. Stop for owner timing verification.

### Owner mandate for the final repository checkpoint

After Phase 13 and final regression validation, present a disposition plan for removing proprietary source and internal materials from externally accessible GitHub and deciding any public distribution repository needs. Follow the [mandatory roadmap checkpoint](ROADMAP.md#mandatory-repository-and-distribution-checkpoint-after-phase-13). First preserve a complete secure private copy with source, history, references, build infrastructure, required assets including four bundled landscapes, licenses and legal notices. Verify private build and maintenance. Preserve runtime assets in distributions.

Review design and theme mockups, reference images, development screenshots, internal plans, temporary scripts, disposable test artifacts, build outputs, sensitive configuration, private information, history, visibility, releases and other exposed copies. File deletion in a new commit leaves older history. Forks, clones and caches can survive even a rewrite. Require explicit approval before any repository deletion, history rewrite, force-push, visibility change, release removal or irreversible cleanup. Record only in Phase 09. Keep development materials available.
