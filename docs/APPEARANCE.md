# Adaptive Atmosphere and design foundation

Settings → Appearance is available from the sidebar and profile button. New profiles start in Adaptive Atmosphere. Choose a preview to enter Fixed Theme, or use Follow System for Quiet Sage in light mode and Lunar Stillness in dark mode. Fixed mode keeps the matching landscape through time changes and restarts. The greeting, date and activity still use local time. The optional display name comes from General settings.

## Palettes and schedule

| Role              | Soft Dawn   | Quiet Sage  | Amber Dusk  | Lunar Stillness |
| ----------------- | ----------- | ----------- | ----------- | --------------- |
| Local time        | 05:00–10:00 | 10:00–15:00 | 15:00–19:00 | 19:00–05:00     |
| Canvas            | #F2EAF7     | #E8F3E9     | #FFE5CD     | #041123         |
| Sidebar           | #F6EFFC     | #F2F9F0     | #FFEEDB     | #08172B         |
| Surface           | #FFFAFF     | #FBFFF9     | #FFF5E7     | #112238         |
| Secondary surface | #F2E2EE     | #DEEDE2     | #F9DFC9     | #192E49         |
| Text              | #422943     | #1B4039     | #522B31     | #FFF2DD         |
| Secondary text    | #644F69     | #415E4D     | #784536     | #C4CDDD         |
| Muted text        | #705970     | #506659     | #785442     | #A6B6CF         |
| Accent            | #84456C     | #326452     | #8E4020     | #B2C7EF         |
| Secondary accent  | #715287     | #546B37     | #815515     | #F1C58D         |
| Accent foreground | #FFFFFF     | #FFFFFF     | #FFFFFF     | #041123         |
| Strong accent     | #62345D     | #224B3D     | #692D1E     | #CFDEFF         |
| Selected          | #E4D6EC     | #D8E7DC     | #F5D6BF     | #20334F         |
| Border            | #52355028   | #2849322B   | #67361C33   | #FFFFFF21       |
| Chart             | #A16D92     | #628774     | #AE6841     | #91ADD9         |

## Design foundation · Phase 12.2A

Use [base.css](../src/styles/base.css) for shared tokens. The approved `references/phase-12/shell/cotidie-living-shell.html` supplies the type proportions, panel and sidebar hues, text, dividers and destination colors. Lunar Stillness anchors dark mode. Light canvases soften the prototype wash for extended reading. Keep panels opaque over the existing layout. Reserve `--color-atmosphere` and `--panel-opacity` for later artwork passes.

- Apply `font: var(--type-…)` with the matching `--tracking-*` token. Newsreader covers the text wordmark, greeting, page, section, card and italic editorial roles. Inter covers nav, UI, secondary text, metadata and Notes. Source Serif 4 covers Journal writing and reading. [main.tsx](../src/main.tsx) imports local Fontsource variable weights and italics with Unicode subsets. The Windows notices include all three OFL licenses.
- Use `--color-canvas` for the native backing, `--color-workspace` for the shell and `--color-surface`, `--color-neutral`, `--color-editor` and `--color-popover` for content. Pair `--color-ink`, secondary and muted text with these surfaces. Reuse selection, focus, action, status and `--icon-*` tokens. Check contrast in all four themes.
- Use the 4px scale, density-aware `--gap` and `--pad`, workspace `--inset`, 32/40px controls, 15/18px icons and 7/9/16px radii. Prefer a single `--stroke` or `--separator`. Reserve floating shadows for menus and dialogs.
- Use `--transition` for short interactions. Preserve reduced motion, interface scale, writing overrides and the engine's separate `--shift` timing. Keep all reference assets outside the build.

## Behavior and ownership

- [model.ts](../src/features/appearance/model.ts) defines stable IDs, artwork, defaults, validation, recovery, timing and resolution. Starts are inclusive local minutes. The most recent start modulo one day wins. The next start ends the current interval. Duplicate or out-of-order edits stay local until valid. Reset restores the four starts only.
- [engine.ts](../src/features/appearance/engine.ts) applies the resolved ID to the document. Its minute-aligned timeout also drives the app clock. Focus, visibility, resume, page and media events trigger re-evaluation. A clock or timezone change without an event is detected on the next tick. It never writes during automatic changes. Appearance, the shell landscape and Wild Plum subscribe to visual changes. TipTap content, history and autosave remain with the existing writing session.
- [Appearance.tsx](../src/features/appearance/Appearance.tsx) is reused by [Settings](SETTINGS.md). Choosing a preview also remembers the fixed theme. “Show landscape across workspaces” uses the former Home artwork preference. Turning it off restores the plain workspace and Home greeting card while retaining theme previews. The motion preference follows the OS by default. Reduce motion takes precedence over smooth transitions.
- [Repository](../src/repositories/appearance.ts) and [native commands](../src-tauri/src/appearance.rs) use migration 006. One optional SQLite row holds only mode, fixed ID, four starts, smooth and artwork. The schema upgrade leaves existing protected payloads and calendar settings in place. There was no explicit stored appearance setting in v5. Invalid fields fall back independently without a repair write. Changes apply after persistence, writes run sequentially and close awaits them. Failures offer Retry. Browser preview changes are temporary.
- Native startup initializes storage and resolves preferences before showing the window and loading writing. The WebView starts hidden with a navy backing. Tauri requests a matching background and light/dark frame, returning frame control to Windows in system mode. Windows controls the fallback frame and system popups. The integrated caption follows the resolved theme. No new shell permissions, personal fields, external services or telemetry.

## Atmospheric Background Integration · Phase 12.2B

The four PNGs directly under `references/phase-12/backgrounds/` match the corresponding entries in `references/cotidie-branch-free.zip` byte for byte. The [production copies](../src/assets/landscapes) replace the previous WebPs in place. Edge's lossless WebP encoder preserved every decoded RGB value at source dimensions. Quality 0.97 produced a much smaller set (537,680 bytes) with measurable differences in fine detail. Lossless preserves the gradients and lights for 5,040,058 bytes total, compared with 5,267,537 bytes of PNGs.

| Landscape       | Pixels   | WebP bytes | Lower edge |
| --------------- | -------- | ---------: | ---------- |
| Soft Dawn       | 1672×941 |  1,270,110 | #F0E3FD    |
| Quiet Sage      | 1671×941 |  1,312,176 | #E1F0E3    |
| Amber Dusk      | 1670×941 |  1,333,966 | #FDD4B1    |
| Lunar Stillness | 1672×941 |  1,123,806 | #000D1E    |

[Landscape.tsx](../src/features/appearance/Landscape.tsx) stays mounted in the shell outside the scrolling route. It appears after startup checks, ignores input and is hidden from assistive technology. [Appearance styles](../src/styles/appearance.css) follow the living shell's top alignment and full width using intrinsic proportions. The last fifth blends into `--color-landscape-edge`, sampled from the bottom four rows. That color also backs failed images.

Home uses full visibility with local contrast support behind the greeting and toolbar controls. Journal uses 48% over the workspace color. All other routes, including Full Search and recovery, use 18%. Writing surfaces and dialogs keep their existing backgrounds.

One image is mounted at rest. The engine waits for decode and discards stale results. During a smooth change, the incoming scene fades over the fully opaque previous scene using the interface's `--shift` and easing. Further changes resolve to the latest preference after the current fade. Manual fades take 320 ms, scheduled fades 1.45 s and scheduled nightfall 1.9 s. Initial rendering, reduced motion and disabled transitions skip the animation.

### Phase 12.2B review

Local captures in `.tools/12.2B/review/` include the prototype and Edge browser preview at 1440×900 with demonstration data and a fixed local time of 18:15. Checked Home across four themes, Journal, Notes and Calendar. Additional checks covered 1366×768, 1920×1080, 2560×1080, 760×520, 85% and 125% interface scale, independent scrolling, rapid changes, schedule boundaries, motion overrides, system mode, image failures, editor history and Quick Search.

The isolated Windows window check and 21 WebView2 launches covered geometry, tray behavior and fixed-theme restarts. Screenshots show browser content only. Physical DPI changes and frame-by-frame native startup remain unverified. Existing panels obscure parts of the scenery, including the moon's lower right at 2560×1080. At some scales the greeting crosses the sunset. Keep the current layout pending separate review.

## Sidebar · Phase 12.2C.1

At 1440×900 and 100% scale, the attached [sidebar](../src/components/layout/Sidebar.tsx) measures 246px with 12px insets, a 62px header, 30px Newsreader wordmark, 14px Inter labels and 18px Lucide icons. Comfortable rows measure 36.4px here and adapt between 34 and 40px. Compact and Spacious retain 32 and 46px. The existing 96px narrow layout applies through 1120px. The navigation scrolls independently between Search and the fixed footer. Free space above the footer yields to content.

[Shell styles](../src/styles/shell.css) mix the existing sidebar color at `--sidebar-opacity` over the single landscape layer, with 6px backdrop blur. Without artwork the surface is opaque. The footer sun or moon opens Appearance. Search displays the configured binding when expanded. Library and Pinned start open each session. Pinned shows six direct shortcuts per page with full titles available on hover and to assistive technology.

The local Edge review in `.tools/12.2C.1/review/` uses sample data at 19:35 on December 26, 2026. Compare `sidebar-themes.png`, four Home views, Notes and Tags & Organization at 1440×900. Checks also covered 1366×768, 1920×1080, 760×520, 125% scale, both density extremes, reduced motion, artwork off, long names, keyboard focus, shortcut changes and recovery history. Separate isolated WebView2 runs covered search, recovery and restarts in all four themes. Physical DPI and screen reader review remain open.

## Sidebar collapse · Phase 12.2C.2

The 68px rail replaces the 96px treatment. The [layout hook](../src/components/layout/useSidebar.ts) applies the 1120px breakpoint after accounting for interface scale. In narrow windows the expanded sidebar overlays the workspace, which keeps its rail allocation. Escape, navigation or moving focus outside dismisses the overlay. The rail always exposes Library destinations. Favorites opens the same six-item pages as Pinned, with keyboard navigation and a link to filtered Full Search.

The shell exposes the effective state through `data-sidebar` and constraints through `data-narrow`. Width and group height use CSS transitions of 240ms inward and 300ms outward. The existing motion rules disable these transitions. The fixed landscape stays outside the animated columns. No artwork space is reserved.

The local Edge review in `.tools/12.2C.2/review/` includes the four theme pairs, `sidebar-themes.png`, Notes, Favorites, a narrow overlay and `sidebar-motion.webp`. The animation samples the actual CSS transitions at 20ms intervals with pauses at both widths. Captures use development data at 1440×900 and the same local time as 12.2C.1. Additional checks covered 1366×768, 1920×1080, 760×520, 125% scale, rapid reversals, reduced motion, selection and undo. Windows checks use disposable profiles for protected persistence, reduced motion, restart and reset. Native frame timing, physical DPI changes and assistive technology remain manual checks.

## Integrated Windows title bar · Phase 12.2C.3

The [transparent caption](../src/styles/caption.css) shares the existing toolbar row. The landscape still starts at the top edge. The wordmark, sidebar toggle, expanded and rail widths, workspace grid, scene opacity, schedule and motion preferences are unchanged. Focus mode alone reserves 44px because it previously hid the toolbar. It keeps application utilities hidden. Loading and retry screens retain window controls.

The right edge holds Notifications, local preferences, a divider and three 46×44px targets in Windows display units. The sample indicator precedes the utilities when present. Interface zoom scales application UI independently. Windows DPI scales the whole caption. Minimize, Maximize or Restore, and Close use thin glyphs, keyboard focus and active or inactive foregrounds. Close uses the Windows red hover treatment. Amber Dusk uses light glyphs over the dark red Home sky and regular ink over subdued workspaces or disabled artwork. See [architecture](ARCHITECTURE.md#windows-caption) and [fallback decisions](DECISIONS.md#phase-122c3--integrated-windows-title-bar).

### Native review

Local files in `.tools/12.2C.3/review/` are outside the bundle. Windows 11 PrintWindow captures include the frame of a disposable WebView2 instance with production frontend assets. Dark pixels at the outer margins include invisible resize bounds. Separate OS popups and compositor shadows are outside these captures. The two sheets use only captured pixels for the window views.

- Compare `titlebar-contact-sheet.png` and `titlebar-controls.png` with `titlebar-lunar-stillness.png`, `titlebar-soft-dawn.png`, `titlebar-quiet-sage.png`, `titlebar-amber-dusk.png`, `titlebar-collapsed.png`, `titlebar-notes.png` and `titlebar-maximized.png`. Additional captures cover 1366×768 and 1920×1080 client areas, 760×520, a narrow overlay, 125% interface and display scaling, inactive snapped state and hover.
- Verified Home, Notes, Journal, Calendar, Tags, Notebooks, Favorites, Archive, Trash and Settings in WebView2. Checked toolbar alignment, scene levels, rapid sidebar changes, focus mode, selection and undo. The profile control can overlap the moon at narrow widths. Its existing translucent background keeps the icon visible. Review this spacing in the final pass.
- Native pointer checks covered move, double-click maximize and restore, drag from maximized, maximize and restore clicks, hover and right-click system menu. Checked resize hit tests, Win+Left, monitor moves between 100% and 125%, maximized work area with auto-hide, minimization, close, tray and restored geometry. The maximize child returned HTMAXBUTTON and a Windows XAML popup appeared on hover. Targeted WM_SYSKEYDOWN messages opened the Alt+Space menu and closed via Alt+F4. A desktop Alt+Space trial moved focus away from the app. Its end-to-end keyboard behavior remains open.
- The native writing suite used the caption to close with a pending title and checked text, attachment and title on restart. The reliability suite covered failed Quit and retry. Testing found and corrected lost double-clicks, a missing right-click menu, Amber Dusk contrast and viewport scrollbar displacement.
- Edge preview retained normal browser chrome. Separate layout-only Edge tests substituted the caption repository with sample data and simulated pixel ratios of 1, 1.25 and 1.5. No browser images are presented as native captures.

### Remaining manual checks

Verify Windows 10, physical 150% DPI, forced-colors startup, screen readers, touch, every edge and corner drag, layout selection from the Snap flyout and physical Alt shortcuts without competing shortcuts. Check other taskbar placements, dock and undock, installer-independent startup frames and contrast throughout scheduled transitions. The existing 760px minimum client width can limit narrow snap zones. Review title bar spacing with the [final refinement checklist](ROADMAP.md#final-visual-refinement-checklist).

## Wild Plum · Phase 12.2D.1

[Wild Plum](../src/features/appearance/WildPlum.tsx) sits between the scrolling navigation and Settings. The [SVG renderer](../src/features/appearance/sprig.ts) ports the paths, highlights, gradients, transforms, depth sorting and staggered growth from `references/phase-12/animations/cotidie-wild-plum.html`. The 14 twigs, 24 leaves, ten buds and seven blossoms retain the reference coordinates. Each flower has six petals and 21 stamens. The reference file stays outside the bundle. Each instance scopes its gradient IDs and ignores pointer, selection and keyboard input. Assistive technology skips the entire decoration.

The zero-basis flex slot uses only remaining height. The SVG meets the left edge, 5px above Settings, with `viewBox="0 0 246 184"` and `xMinYMax meet`. At 189px or more it fits at full size. From 80px to 189px it scales proportionally. Below 80px, including navigation overflow, it hides. A ResizeObserver watches the slot in logical pixels, so density, scaling, folds, pins and the narrow overlay use the same rule. Restoring space or returning to a wide window restores the finished illustration.

### Motion and appearance

- The [motion controller](../src/features/appearance/plumMotion.ts) waits for the mounted, measured sidebar after startup preferences and writing have loaded. At zero progress the original basal twig, leaf and bud are visible. After 550ms, growth runs for 1130ms with the reference smoothstep easing and 70ms frame-delta cap. A saved rail skips startup. Expanding the rail or opening an overlay can start growth immediately. The three-second cooldown runs from the last bloom start and lives only in memory.
- Collapse cancels pending work and fades the current pose over 100ms within the approved 240ms collapse. This replaces the demo's 680ms reverse. The 300ms sidebar expansion stays intact. A 160ms fade reveals the drawing, including the finished pose during cooldown. Navigation, focus, dialogs and theme changes never restart growth. There is no idle animation.
- [Botanical palettes](../src/features/appearance/plumPalettes.ts) follow the existing resolved theme. Soft Dawn opens to 0.81, Quiet Sage to 1.00, Amber Dusk to 0.91 and Lunar Stillness to 0.86. Gradient stops ease over 650ms and openness shifts over 720ms independently of growth. Disabling smooth theme transitions applies both immediately. The landscape toggle remains independent.
- Animated is the default. Effective reduced motion from the app and OS immediately finishes the drawing and suppresses fades, growth and interpolation. Static and Off are internal modes for a later Settings pass. There are no new preferences or database fields.

### Review evidence

Local files in `.tools/12.2D.1/review/` are separate from application assets.

- The four theme PNGs, collapsed rail and additional resolution captures show native Windows WebView2 client areas with the production frontend and an isolated empty profile. The contact sheet uses the 1440×900 sidebar crops. `wild-plum-motion.mp4` records actual startup, collapse and re-expansion. The responsive sheet pairs native views with Edge sample data, including overflowing favorites and folded groups.
- `wild-plum-reference-comparison.png` pairs the original and Edge preview at 2× pixel density. `wild-plum-bloom-sequence.png` samples the production drawing function deterministically at 0%, 15%, 30%, 50%, 75% and 100%. At all six stages in all four themes, the 981 descendant elements matched the reference in order and attributes after normalizing gradient IDs. All computed gradient stop colors matched. The surrounding sidebar retains Cotidie's own background.
- Checked 1920×1080, 1440×900, 1366×768, 760×520 and a taller narrow overlay. Edge checks covered 85–125% interface scale, simulated pixel ratios up to 2, rapid reversals, manual and scheduled changes, live reduced motion, focus, navigation, editor selection and typing. Native checks covered minimize and restore, window state, tray and disposable restarts. Physical mixed-DPI transitions and screen reader testing remain open.

## Wild Plum occasional breeze · Phase 12.2D.2

### Breeze scheduling · Phase 12.2D.2c

The owner approved Natural on desktop. The botanical sidebar and Natural breeze are complete pending owner verification of the timing. In Animated mode, only the initial startup bloom can schedule a 6–10 second wait. The sidebar must be expanded, visible and eligible when that bloom finishes. A skipped or interrupted introduction never retries. Workspace navigation leaves the timer alone.

The [breeze controller](../src/features/appearance/plumBreeze.ts) independently samples a uniform rest interval for the resolved theme after each breeze and when eligibility returns. Sidebar expansion and theme changes use regular intervals once the drawing is stationary. A late timeout after sleep is discarded.

| Theme           | Existing power | Multiplier | Duration | Rest interval |
| --------------- | -------------: | ---------: | -------: | ------------: |
| Soft Dawn       |          0.858 |       2.00 |    4.2 s |       20–35 s |
| Quiet Sage      |          1.150 |       1.70 |    3.6 s |       15–25 s |
| Amber Dusk      |          0.968 |       2.00 |    4.0 s |       20–30 s |
| Lunar Stillness |          0.580 |       2.50 |    4.8 s |       25–40 s |

- Editing in contenteditable areas, titles, search or other writable fields eases active movement to rest over 180ms. Only input and composition activity matters. The controller never reads keys or text. Composition blocks scheduling through completion. After eight quiet seconds, a full rest interval starts.
- Manual and scheduled theme changes use the same short settle. Color and openness retain their existing transitions. The next interval uses the new theme after the sprig is stationary.
- Blur, minimization, hidden documents, open dialogs, collapse and loss of space cancel the breeze and restore exact paths and transforms. Effective reduced motion and Static show the finished drawing immediately. Off hides it. The Settings redesign will expose Animated, Static and Off. This phase adds no preference.
- The [renderer](../src/features/appearance/sprig.ts) follows `references/phase-12/animations/cotidie-breeze-studio.html`. It parses resting twig coordinates once and applies the same traveling displacement to stems, highlights and attachment points. Leaves, buds and delayed blossoms rotate locally. Only 28 paths and 41 tip groups change during a breeze. There is one pending timeout at most and no idle frame loop, React frame updates or layout reads during movement.

### Natural breeze · Phase 12.2D.2b

The table uses the base powers from `references/phase-12/animations/cotidie-breeze-studio.html`, which already include the Phase 12.2D.2 intensity adjustments. Apply the Natural multiplier once. The sweep reverses at 40% strength and lifts again at 14% before settling. Displacement grows with normalized distance from the fixed base raised to 1.24. Local rotation follows a separate clock with stronger leaf flutter and a longer blossom delay.

In Edge, all 981 SVG descendants and gradient colors matched studio variant 2 after normalizing gradient IDs at 0%, 18%, 32%, 38%, 52%, 61%, 65%, 78%, 81%, 90% and 100% in every theme. Bounds sampled at each percentage point stayed clear of navigation and Settings at 1366×768, 1440×900, 1920×1080 and 2560×1440 (2048×1152 at emulated 125%). The original left-edge stem entry remains unchanged.

`.tools/12.2D.2b/review/` contains a comparison sheet and normal-speed WebView2 captures of Lunar Stillness and Quiet Sage, including the full 1440×900 Sage window. Only the external harness shortened waits.

### Earlier breeze review · Phase 12.2D.2

In `.tools/12.2D.2/review/`, the Lunar and Sage MP4s show native WebView2 at 1440×900 and 100% scaling, cropped to the bottom 246×330 pixels. An isolated external harness shortened the wait while retaining real motion duration. The comparison and sequence PNGs are deterministic Edge samples at 2× and 1× respectively. All 981 descendant elements and gradient colors matched the intensity-adjusted prototype at 0%, 25%, 40%, 52%, 65%, 80% and 100% in all four themes after normalizing gradient IDs.

Checked 1366×768, 1440×900 and 1920×1080 in WebView2 and Edge. The 2560×1440 check used Edge at 2048×1152 logical pixels and a device scale factor of 1.25. Physical Windows scaling and owner review of the cadence during ordinary writing remain open.

## Historical review record · Phase 6.5

[Soft Dawn](review/screenshots/themes/home-soft-dawn.png) · [Quiet Sage](review/screenshots/themes/home-quiet-sage.png) · [Amber Dusk](review/screenshots/themes/home-amber-dusk.png) · [Lunar Stillness](review/screenshots/themes/home-lunar-stillness.png)

[Notes](review/screenshots/themes/notes-lunar-stillness.png) · [Journal](review/screenshots/themes/journal-amber-dusk.png) · [Calendar](review/screenshots/themes/calendar-lunar-stillness.png) · [Tags](review/screenshots/themes/tags-soft-dawn.png) · [Appearance](review/screenshots/themes/appearance-settings.png)

These are 1920×1080 Edge client-area captures of the React application, using the development repository and a fixed local demo time of 18:15 on December 17. Home uses the same sample content and time throughout. Native chrome is outside the captures. The existing Inter typography, text wordmark, quick actions, highlights, prompt and weekly chart remain. The narrower greeting places the sun and moon farther right than the full-width mockups. The supplied artwork differs in mountain contours and lighting. Initial crops lost foreground depth, especially at night. A narrower scene, adjusted horizon and minimum height restored the layered mist and trees.

- Edge automation covered all four themes on Home, Notes, Journal, Calendar, Tags and the existing Archive screen. Checked schedule boundaries with a simulated clock, midnight, duplicate start, reset, fixed morning greeting, system changes, motion and artwork switches. Sampled image opacity and heading position during each scheduled transition. Checked focus, selection, scroll offset, undo, redo, continued typing and open dialogs in Notes and Journal during changes with pending browser edits.
- Checked Home and Settings at 760×520, 1024×640, 1366×768, 1600×900, 1920×1080 and 2560×1440, plus simulated 125%, 150% and 200% pixel ratios. Checked sun and moon bounds and horizontal overflow. Reviewed representative crops and full pages. Token tests cover foreground pairs at 4.5:1 and chart marks at 3:1. This does not establish complete accessibility conformance or frame-by-frame contrast during motion.
- Windows checks use isolated profiles. Window geometry and tray checks are separate from the 13 WebView2 launches covering writing, Calendar, Tags, a custom schedule, disabled smooth motion and restart in each fixed theme. No owner database was opened.
- Remaining checks include physical scaled displays, actual sleep and timezone changes, screen readers, Windows system appearance changes on hardware, native frame-by-frame startup flash inspection and simultaneous switching during a slow native disk write. Native restart tests verify the resolved Home theme, not every compositor frame. Owner visual review remains open.
