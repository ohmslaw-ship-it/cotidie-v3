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

## Development sequence

- **1 · Application groundwork** — implemented.
- **2 · Home dashboard** — implemented.
- **3 · Notes workspace** — implemented.
- **4 · Journal workspace** — implemented.
- **5 · Calendar interface** — implemented.
- **6 · Tags and organization** — implemented for review. See [Tags](TAGS.md).
- **6.5 · Adaptive Atmosphere** — implemented for review. See [Appearance](APPEARANCE.md).
- **7 · Archive and recovery** — refine restoration, backup integrity and recovery workflows.
- **8 · Settings and personalization** — reuse Appearance and add date formats, notifications and persistent tray preference.
- **9 · Global search refinement** — relevance, filtering and performance with large collections.
- **10 · Cross-module integration and reliability** — navigation, autosave, failures and regression coverage. Evaluate independent tabs and Markdown mode. Reminders, streaks and multiple journals remain future work. Mood tracking remains undecided.
- **11 · Production polish and packaging** — licensing, signing, high DPI, multiple monitors, installation and migration from the provisional identifier.
- **12 · Design Overhaul & Refinement Pass** — review the entire application together after all primary features are implemented, including accessibility and responsive behavior.
- **13 · Security & Privacy Pass** — review privacy, local data protection, permissions, dependencies, validation, backups and recovery. Revisit independent password protection.

Keep the final two passes in this order. Follow changes from either pass with relevant regression tests and rebuild release artifacts.
