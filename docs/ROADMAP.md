# Roadmap

## Foundation review • December 14, 2026

- [x] Scaffold Windows Tauri runtime, strict frontend, lockfiles, checks and migration tracking.
- [x] Build shared controls, semantic styles, native window configuration, optional tray menu and seven routes.
- [x] Build Home with independent landscape, greeting, actions, recent items, prompts and weekly counts derived from the loaded collection.
- [x] Test frontend interactions, model logic and migration version handling. Compile Windows release. Check Edge layout at 760, 1024, 1366, 1672, 1920 and 2560 CSS pixels wide.
- [x] Launch the Windows release, verify SQLite integrity, exercise minimize, maximize, restore and close. Confirm simultaneous browser and desktop development servers.
- [x] Exercise resize, move, normal and maximized state persistence, session-only close to tray, Show and Quit in a native Windows integration check.
- [ ] Manually check the Explorer tray menu, scaled 4K and multi-monitor behavior.
- [ ] Owner review of visual and architectural foundation. Pause feature implementation here.

## Next after approval

1. Resolve protection and recovery requirements, journal cardinality and editor format. Validate protected SQLite storage with disposable records before accepting real writing.
2. Build a shared writing and autosave path for Notes and Journal, including pending edits on navigation and shutdown. Connect Home, favorite management and display name to real records.
3. Add calendar, tags, archive, sorting and full-content search. Confirm the organization model first.
4. Complete preferences, persistent tray behavior, appearance, meaningful notifications, backup and recovery.
5. Verify accessibility, performance, failure recovery, high DPI, licensing and signed commercial packaging. Obtain acceptance before release.

All non-Home routes currently identify their development status. No installer or release-readiness claim is implied.
