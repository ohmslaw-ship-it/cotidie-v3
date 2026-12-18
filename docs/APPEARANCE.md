# Adaptive Atmosphere · Phase 6.5

Settings → Appearance is available from the sidebar and profile button. New profiles start in Adaptive Atmosphere. Choose a preview to enter Fixed Theme, or use Follow System for Quiet Sage in light mode and Lunar Stillness in dark mode. Fixed mode keeps the matching landscape through time changes and restarts. The greeting, date and activity still use local time. The optional display name comes from General settings.

## Palettes and schedule

| Role              | Soft Dawn   | Quiet Sage  | Amber Dusk  | Lunar Stillness |
| ----------------- | ----------- | ----------- | ----------- | --------------- |
| Local time        | 05:00–10:00 | 10:00–15:00 | 15:00–19:00 | 19:00–05:00     |
| Canvas            | #F8EFF0     | #F2F6F2     | #F8EEE6     | #151E28         |
| Sidebar           | #EEDFE2     | #E5ECE5     | #EFDFD3     | #111922         |
| Surface           | #FDF6F6     | #F9FCF8     | #FFF6EE     | #202C39         |
| Secondary surface | #F1E1E6     | #E4EDE3     | #F3E0D0     | #263646         |
| Text              | #352235     | #192A21     | #37231B     | #E1E8F0         |
| Secondary text    | #604653     | #41584A     | #664939     | #C0CEDD         |
| Muted text        | #684E58     | #4F6355     | #6F5242     | #A9BCD0         |
| Accent            | #895467     | #48674E     | #965536     | #A2BAD3         |
| Accent foreground | #FFFFFF     | #FFFFFF     | #FFFFFF     | #122131         |
| Strong accent     | #67394F     | #304E3A     | #763D26     | #C4D9EF         |
| Selected          | #E6C1CC     | #CADFC6     | #EDC9AC     | #354B61         |
| Border            | #E8D2D9     | #D3DFD4     | #E7D2C1     | #344352         |
| Chart             | #B57B90     | #728F73     | #B77B55     | #849FB9         |

[base.css](../src/styles/base.css) owns the palettes, derived editor and control colors, tag hues, semantic status variants and transitions. The nighttime Home action uses a darker slate surface (#3A526D) with light text to keep the landscape prominent. Tag icons keep a dark foreground on their individual colors.

## Behavior and ownership

- [model.ts](../src/features/appearance/model.ts) defines stable IDs, artwork, defaults, validation, recovery, timing and resolution. Starts are inclusive local minutes. The most recent start modulo one day wins. The next start ends the current interval. Duplicate or out-of-order edits stay local until valid. Reset restores the four starts only.
- [engine.ts](../src/features/appearance/engine.ts) applies the resolved ID to the document. Its minute-aligned timeout also drives the app clock. Focus, visibility, resume, page and media events trigger re-evaluation. A clock or timezone change without an event is detected on the next tick. It never writes during automatic changes. Only Appearance and the Home landscape subscribe to visual changes. TipTap content, history and autosave remain with the existing writing session.
- [Appearance.tsx](../src/features/appearance/Appearance.tsx) is reused by [Settings](SETTINGS.md). Choosing a preview also remembers the fixed theme. The two switches control smooth transitions and Home artwork. Previews remain available with Home artwork off. The motion preference follows the OS by default. Reduce motion takes precedence over smooth transitions.
- [Repository](../src/repositories/appearance.ts) and [native commands](../src-tauri/src/appearance.rs) use migration 006. One optional SQLite row holds only mode, fixed ID, four starts, smooth and artwork. The schema upgrade leaves existing protected payloads and calendar settings in place. There was no explicit stored appearance setting in v5. Invalid fields fall back independently without a repair write. Changes apply after persistence, writes run sequentially and close awaits them. Failures offer Retry. Browser preview changes are temporary.
- Native startup initializes storage and resolves preferences before showing the window and loading writing. The WebView starts hidden with a navy backing. Tauri requests a matching background and light/dark frame, returning frame control to Windows in system mode. Native buttons, title bar colors and system popups remain subject to Windows. No new shell permissions, personal fields, external services or telemetry.

## Artwork and motion

All four original PNGs were under `references/landscapes/`, including `quiet-sage-landscapequiet-sage-landscape.png`. UI references were under `references/themes/`. The originals remain unchanged. The [production copies](../src/assets/landscapes) use WebP at 1672×941, encoded locally at quality 0.955. Combined size fell from 7,435,464 to 692,784 bytes. Only the four local WebPs ship.

[Landscape.tsx](../src/features/home/Landscape.tsx) prioritizes the active image and gives the other three low priority on Home. [home.css](../src/styles/home.css) uses proportional cover crops, individual horizons, top and side masks and an isolated additive crossfade. The moon gets a narrower crop to retain foreground trees. The engine waits for image decode before starting a smooth change and ignores superseded requests. Scheduled changes take 1.45 seconds, increasing to 1.9 seconds into Lunar Stillness. Manual changes take 320 ms. Night transitions switch text polarity near the steepest part of the surface transition. Reduced motion or disabling transitions removes the fade.

## Review record

[Soft Dawn](review/screenshots/themes/home-soft-dawn.png) · [Quiet Sage](review/screenshots/themes/home-quiet-sage.png) · [Amber Dusk](review/screenshots/themes/home-amber-dusk.png) · [Lunar Stillness](review/screenshots/themes/home-lunar-stillness.png)

[Notes](review/screenshots/themes/notes-lunar-stillness.png) · [Journal](review/screenshots/themes/journal-amber-dusk.png) · [Calendar](review/screenshots/themes/calendar-lunar-stillness.png) · [Tags](review/screenshots/themes/tags-soft-dawn.png) · [Appearance](review/screenshots/themes/appearance-settings.png)

These are 1920×1080 Edge client-area captures of the React application, using the development repository and a fixed local demo time of 18:15 on December 17. Home uses the same sample content and time throughout. Native chrome is outside the captures. The existing Inter typography, text wordmark, quick actions, highlights, prompt and weekly chart remain. The narrower greeting places the sun and moon farther right than the full-width mockups. The supplied artwork differs in mountain contours and lighting. Initial crops lost foreground depth, especially at night. A narrower scene, adjusted horizon and minimum height restored the layered mist and trees.

- Edge automation covered all four themes on Home, Notes, Journal, Calendar, Tags and the existing Archive screen. Checked schedule boundaries with a simulated clock, midnight, duplicate start, reset, fixed morning greeting, system changes, motion and artwork switches. Sampled image opacity and heading position during each scheduled transition. Checked focus, selection, scroll offset, undo, redo, continued typing and open dialogs in Notes and Journal during changes with pending browser edits.
- Checked Home and Settings at 760×520, 1024×640, 1366×768, 1600×900, 1920×1080 and 2560×1440, plus simulated 125%, 150% and 200% pixel ratios. Checked sun and moon bounds and horizontal overflow. Reviewed representative crops and full pages. Token tests cover foreground pairs at 4.5:1 and chart marks at 3:1. This does not establish complete accessibility conformance or frame-by-frame contrast during motion.
- Windows checks use isolated profiles. Window geometry and tray checks are separate from the 13 WebView2 launches covering writing, Calendar, Tags, a custom schedule, disabled smooth motion and restart in each fixed theme. No owner database was opened.
- Remaining checks include physical scaled displays, actual sleep and timezone changes, screen readers, Windows system appearance changes on hardware, native frame-by-frame startup flash inspection and simultaneous switching during a slow native disk write. Native restart tests verify the resolved Home theme, not every compositor frame. Owner visual review remains open.
