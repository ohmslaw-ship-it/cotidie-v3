# Decision log

## Confirmed by the owner

- SQLite only. No mirrored Markdown directory or sync conflicts.
- Password protection or encryption is required from launch. The review build accepts no personal writing. Its metadata database has no encryption or password protection.
- Offer close to tray. The foundation uses a session-only tray checkbox with ordinary exit by default. Persist the preference when Settings exists.
- Plan for a future commercial product. The local identifier `local.cotidie.foundation` is provisional. Choose a publisher-controlled identifier and migration path before distributing builds. Review licensing, signing, updates and installer assets first. The Windows generic application icon is a temporary OS resource for the executable and tray.

## Engineering choices

- Keep browser preview and desktop development on separate loopback ports with independent Vite caches. Use an exact release path in the Windows launcher to avoid resolving a different installed copy. Allow normal window operation if tray creation fails.

- Tauri 2 uses installed WebView2 and keeps native capabilities narrow. Windows decorations preserve native controls, resizing and DPI handling. They add a standard title bar above the design.
- React, strict TypeScript, Vite, Tailwind 4, local Inter, Lucide and Vitest fit the spec. CSS handles precise desktop geometry. Hash navigation needs no server fallback or routing package for seven flat destinations.
- Rust and bundled SQLite via rusqlite keep SQL out of renderer components. Revisit the SQLite build before protected storage. No content schema has been committed.
- Defer TipTap until the editor model is approved. Defer Zustand until shared state warrants it. Current state is small and component-owned.
- The light theme and Monday week start are review defaults. Development data is visibly labeled. Release shows empty lists. No false unread dot is drawn.

## Pending product decisions

Before content migrations decide between a password gate and encrypted data at rest, recovery expectations, one entry per day versus multiple entries versus daily sections, and conventional rich text versus Markdown-first versus blocks. Before organization and appearance work decide whether tags or folders lead and whether dark mode ships initially.
