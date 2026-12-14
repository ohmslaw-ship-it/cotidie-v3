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

## Later phases

1. After review, reuse the mini calendar and date queries in full Calendar and complete shared tag management. Consider reminders, streaks, independent password protection and multiple journals in later design work. Leave mood tracking undecided.
2. Complete preferences, persistent tray behavior, appearance, notifications, backups and recovery. Plan independent note tabs. Revisit Markdown mode.
3. Verify licensing, signing, high DPI, multi-monitor behavior, installation and migration from the provisional application identifier.
