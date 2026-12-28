# Roadmap

## Foundation review • December 14, 2026

- [x] Scaffold Windows Tauri runtime, strict frontend, lockfiles, checks and migration tracking.
- [x] Build shared controls, semantic styles, native window configuration, optional tray menu and seven routes.
- [x] Build Home with independent landscape, greeting, actions, recent items, prompts and weekly counts derived from the loaded collection.
- [x] Test frontend interactions, model logic and migration version handling. Compile Windows release. Check Edge layout at 760, 1024, 1366, 1672, 1920 and 2560 CSS pixels wide.
- [x] Launch the Windows release, verify SQLite integrity, exercise minimize, maximize, restore and close. Confirm simultaneous browser and desktop development servers.
- [x] Exercise resize, move, normal and maximized state persistence, session-only close to tray, Show and Quit in a native Windows integration check.
- [ ] Manually check the Explorer tray menu, scaled 4K and multi-monitor behavior.

- [x] Owner authorized Notes work and resolved protection and recovery expectations.

## Notes review • December 15, 2026

- [x] Shared TipTap editor, media blocks, rich text, formatting, undo/redo and serialized autosave.
- [x] SQLite migration 002, Windows DPAPI protection, revision checks, native close and tray integration.
- [x] Notes collection, filtering, sorting, tags, notebook and folder assignment, favorites, focus mode, Archive and recoverable Trash.
- [x] Connect Home, global note search and active-note weekly totals. Keep browser samples isolated.
- [x] Check Edge layouts from 760 through 1920 pixels, long writing, media, lifecycle, shortcuts and Windows restart with disposable data.
- [x] Owner authorized the Journal phase.
- [ ] Stress-test large collections, near-limit attachments, forced shutdown, accessibility and recovery before commercial release.

## Journal review • December 15, 2026

- [x] Migration 003, protected journal metadata, shared editor and save queue, multiple entries per local date and optional titles.
- [x] Keyboard calendar, week preference, history and same-day navigation, per-entry prompt context, Home, favorites, tags, search, Archive and Trash.
- [x] Verify calendar and switching tests, Edge layouts at 760–1920 pixels, Windows restart with disposable content and unbundled Windows build.
- [ ] Owner review of Journal. Check assistive technology, large histories and scaled displays before release.

## Calendar module • December 15, 2026

- [x] Shared calendar arithmetic, keyboard controls, month jump, daily browsing, activity indicators, unique monthly totals and collapsible day details.
- [x] Open and create in the existing editors. Protect optional note assignments, include latest modifications, and keep Home weekly creation totals explicit.
- [x] Verify Edge layouts from 760 to 1920 pixels, lifecycle and date changes, 50,000 synthetic summaries in memory, and isolated Windows restart with assigned writing.
- [ ] Owner visual review. Check real assistive technologies, scaled displays and large encrypted libraries before release.
- Future Calendar work includes an optional Archive filter, yearly overview and writing heatmap. Revisit history requirements before describing past editing activity.

## Tags and organization • December 15, 2026

- [x] Shared protected catalog, transactional upgrade, editor integration, global tag navigation, responsive grid and organization table.
- [x] Bulk add and remove, merge with overlap handling, reversible deletion and active counts. Preserve existing notebooks and folders.
- [x] Check Windows restarts, migration and rollback, keyboard interaction, mixed selections, 10,000 synthetic tags and Edge layouts at 760–1920 pixels.
- [ ] Owner review and large protected-library profiling. Consider nested tags and saved smart collections in future work.

## Adaptive Atmosphere · December 18, 2026

- [x] Four application palettes, bundled landscape artwork, adaptive, fixed and system modes, custom starts and reusable Appearance settings.
- [x] Migration 006, theme startup, transitions, contrast tests, Edge review and isolated Windows restart checks. See [screenshots and verification](APPEARANCE.md).
- [ ] Owner review, physical display scaling, native startup capture, assistive technology and sleep/wake testing.

## Archive and recovery · December 18, 2026

- [x] Protected lifecycle metadata, transactionally guarded recovery and purge, previous-state restoration and migration 007.
- [x] Shared Archive workspace, read-only previews, filtered page selection, tag conflicts, historical creation counts and indefinite retention. See [review and screenshots](ARCHIVE.md).
- [x] Automated frontend, Rust, Edge and isolated Windows restart checks. Rebuilt unbundled executable.
- [ ] Owner review. Profile large encrypted libraries and exercise forced shutdown, concurrent processes, assistive technologies and physical display scaling.

## Settings and personalization · December 19, 2026

- [x] Nine Settings categories, protected preference upgrades, safe resets, startup behavior, Windows tray controls and local reminders. See [Settings](SETTINGS.md).
- [x] Shared editor presentation and preview, dashboard visibility, week numbers, shortcut customization, storage reporting and confirmed retention.
- [ ] Owner review, physical DPI and assistive technology testing, Windows sign-in lifecycle, real sleep and travel tests, and large-library concurrency profiling.

Future enhancements include optional local and private Journal mood tracking, dashboard rearrangement, additional localization, full Markdown mode, advanced reminder scheduling and portable encrypted backup and restoration.

## Global Search Refinement · December 20, 2026

- [x] Quick Search and Full Search, worker index, operators and filters, contextual previews, protected histories and shared editor Find and Replace. See [Search](SEARCH.md) and the [review captures](review/screenshots/search/).
- [x] Check synthetic workloads through 50,000 documents, actual DPAPI reads with disposable content and isolated WebView2 restarts.
- [ ] Owner review. Stop before Phase 10 until approved. Retain the current visual system.
- Future possibilities include saved searches, advanced Boolean queries, optional semantic search and explicitly scoped attachment text extraction. No AI, OCR, transcription, cloud, regular expression or multi-document editing work is authorized here.

## Cross-module integration and reliability · December 21, 2026

- [x] Owner authorized Phase 10. Added profile-scoped instance ownership, bounded autosave, ordered imports, failed-close recovery, render isolation and search recovery. See [issue register and verification](RELIABILITY.md).
- [x] Checked forced termination and SQLite integrity, DPAPI libraries through 50,000 records, a 5,000-record WebView2 run, 12 MiB of attachments, long rich text, clock simulation, repeated navigation and the unbundled executable.
- [x] Evaluated tabs and deferred them pending independent history, save, media, lifecycle and memory ownership. Keep dedicated Markdown mode deferred.
- [ ] Owner review. Retest long startup, large attachments, physical displays, assistive technology, actual sleep, sign-in, notification activation and extended native idle. No open Phase 10 product questions.

## Production polish and packaging · December 22, 2026

- [x] Owner approved private Windows x64 packaging. See [installer behavior, migration rehearsal, licensing, performance and test limits](PACKAGING.md).
- [x] Preserve account protection and the current identifier. Keep signing and updater activation deferred.
- [x] Owner authorized Phase 12.2A. Track physical DPI, mixed monitors, Windows 10, missing runtime and long-session validation separately.

## Development sequence

- **1 · Application groundwork** — implemented.
- **2 · Home dashboard** — implemented.
- **3 · Notes workspace** — implemented.
- **4 · Journal workspace** — implemented.
- **5 · Calendar interface** — implemented.
- **6 · Tags and organization** — implemented for review. See [Tags](TAGS.md).
- **6.5 · Adaptive Atmosphere** — implemented for review. See [Appearance](APPEARANCE.md).
- **7 · Archive and recovery** — implemented for review. See [Archive & Recovery](ARCHIVE.md).
- **8 · Settings and personalization** — implemented for review. See [Settings](SETTINGS.md).
- **9 · Global search refinement** — implemented for review. See [Search](SEARCH.md).
- **10 · Cross-module integration and reliability** — implemented for review. See [Reliability](RELIABILITY.md). Streaks and multiple journals remain future work.
- **11 · Production polish and packaging** — implemented for private review. See [Packaging](PACKAGING.md).
- **12 · Comprehensive Design Overhaul & Refinement** — review the entire application together after all primary features are implemented, including accessibility and responsive behavior.
- **13 · Security and Privacy Audit** — final technical phase after the design overhaul. Review privacy, local data protection, permissions, dependencies, validation, backups and recovery. Revisit independent password protection.

### Phase 12 design requirements

- [x] **12.2A · Design Foundation** — owner approved. See [typography, theme tokens and surface conventions](APPEARANCE.md#design-foundation--phase-122a). Checked four themes in Edge, writing preferences, desktop sizes and isolated WebView2 restarts.
- [x] **12.2B · Atmospheric Background Integration** — owner approved the [shared branch-free landscapes](APPEARANCE.md#atmospheric-background-integration--phase-122b), workspace visibility, motion and offline fallback.
- [x] **12.2C.1 · Sidebar structure, styling and navigation** — owner approved the [expanded sidebar](APPEARANCE.md#sidebar--phase-122c1), Quick Search, Library and Pinned groups, recovery tabs and Appearance shortcut.
- [x] **12.2C.2 · Sidebar collapse, responsive behavior and persistence** — owner approved the [navigation rail](APPEARANCE.md#sidebar-collapse--phase-122c2), temporary narrow overlay, Favorites, shortcut and profile restoration.
- [x] **12.2C.3 · Integrated Windows title bar** — owner approved the [integrated caption](APPEARANCE.md#integrated-windows-title-bar--phase-122c3). Keep the standard frame available for high contrast and initialization failure.
- [x] **12.2D.1 · Wild Plum botanical sidebar integration** — ported the [reference illustration and bloom](APPEARANCE.md#wild-plum--phase-122d1), four palettes, responsive visibility, reduced motion and runtime cooldown. Review files are in `.tools/12.2D.1/review/`.
- [x] Owner approved the Phase 12.2D.1 illustration and bloom.
- [x] **12.2D.2 · Occasional breeze** — [four theme profiles and randomized intervals](APPEARANCE.md#wild-plum-occasional-breeze--phase-122d2) after bloom. Editing and IME input require eight quiet seconds before a new interval. Focus, visibility, dialogs, sidebar space and reduced motion gate movement. No idle frame loop.
- [x] Owner accepted 12.2D.2 behavior and selected Natural for greater visibility.
- [x] **12.2D.2b · Wild Plum Natural breeze** — ported [studio variant 2](APPEARANCE.md#natural-breeze--phase-122d2b) and verified all four themes with the existing schedule and safeguards.
- [x] Owner visually approved the Natural breeze on desktop.
- [x] **12.2D.2c · Wild Plum scheduling** — botanical sidebar and Natural breeze implementation complete with a [one-time startup wait and shorter theme intervals](APPEARANCE.md#breeze-scheduling--phase-122d2c).
- [ ] Stop after 12.2D.2c for owner verification of the new scheduling on desktop.
- [ ] **Settings redesign · Botanical accents preference** — offer Animated, Static and Off. Preserve reduced motion.

- Review the definitive logo, text wordmark, application and tray icons, installer branding, surface hierarchy, responsive behavior and accessibility together.

- Include Quick Search, Full Search, previews, filters and Find and Replace in the comprehensive review. Preserve reduced motion and editor personalization.
- Include Settings in the comprehensive review. Preserve editor typography choices, interface density and scale in the future design system.
- Establish one design system before designing individual workspaces. Use the approved Lunar Stillness mockup as a primary benchmark. Review the saved references under references/design-overhaul, references/themes and references/landscapes.
- Reconsider typography including editorial serif headings and review iconography. Recalibrate application-wide spacing, screen utilization, sidebar proportions, cards and surface hierarchy.
- Revisit greeting composition with the future dashboard layout. Preserve the approved artwork's existing stars, lighting and fades across all four themes.

#### Final visual refinement checklist

- [ ] Reassess Wild Plum placement, scale, color balance and animation subtlety.
- [ ] Review sidebar section heading prominence.
- [ ] Review Home action card proportions, especially with the sidebar collapsed.
- [ ] Make the supporting greeting copy more personal.
- [ ] Polish notification and profile visuals.
- [ ] Review final title bar spacing and alignment, including narrow windows over bright artwork.
- [ ] Check typography, iconography and spacing consistency across workspaces.

### Phase 13 security and privacy requirements

Review installer and uninstaller security, startup ownership, identifier migration, update verification, signing credentials and protected recovery.

Review data protection, key recovery, portable encrypted backups, application identifier migration, database and filesystem remnants, permanent deletion limitations, dependency security, application permissions and privacy guarantees. Include preference storage, notification privacy, OS registration, automatic retention and independent password protection. Maintain secure practices during every phase.

Audit index privacy and disposal, decrypted process memory, protected history, query logging, input validation, search dependencies and stale or deleted results.

Review the default Windows named-object ACL and cross-session activation, crash dumps, fallback index retention, account-key loss, large IPC buffers and schema-compatible protected filename options. Keep the comprehensive design pass before this security review.

Keep the final two passes in this order. Follow changes from either pass with relevant regression tests and rebuild release artifacts.

## Mandatory repository and distribution checkpoint after Phase 13

After Phase 13 and final regression validation, present an owner decision plan for the externally accessible GitHub project and any separate public distribution repository. The owner intends to remove proprietary source and internal development materials from external access. Preserve all materials through development.

1. Secure a complete private copy first. Preserve source and necessary history, important design references, build infrastructure, production assets including the four bundled atmospheric landscapes, licenses and legal notices. Verify a clean private build and ongoing maintainability before removing anything.
2. Inventory source exposure, internal references, theme and design-overhaul mockups, development images and screenshots, planning documents, temporary scripts, disposable tests and artifacts, unnecessary outputs, sensitive configuration and accidental private information. Distinguish runtime assets from review images and keep required assets in distributions.
3. Assess visibility, historical commits, forks, clones, caches, release assets and other accessible copies separately. A new deletion commit leaves old history available. Rewriting history cannot guarantee recall of prior copies.
4. Require explicit owner approval before deleting repositories, changing visibility, rewriting history, force-pushing, removing release assets or any irreversible cleanup. Keep all development materials available through Phase 13.
