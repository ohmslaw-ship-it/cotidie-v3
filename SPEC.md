# cotidie — Product & Development Specification

## 1. Product Overview

**Application name:** cotidie  
**Platform:** Desktop PC, Windows-first  
**Category:** Note-taking, personal journaling and organization  
**Development target:** Production-quality, extensible desktop application.

cotidie is a sophisticated personal workspace for capturing thoughts, organizing information and reflecting on everyday life.

The application should feel calm, intentional, responsive and mature. It should prioritize usability over decoration while maintaining a distinctive visual identity.

The supplied UI mockup is the primary visual reference.

## 2. Core Design Principles

- Desktop-first design, not a mobile interface stretched to fit a desktop.
- Clean, neutral backgrounds.
- Restrained and consistent color palette.
- Clear separation between functional components.
- Effective utilization of available screen space.
- Generous but purposeful spacing.
- Strong typographic hierarchy.
- Minimal visual noise.
- Consistent iconography.
- Subtle, functional animations.
- Fast and predictable interactions.
- No unnecessary gradients, glassmorphism or excessive shadows.
- No application logo. Display the name "cotidie" using typography alone.

The application must not resemble a generic administration dashboard or an unfinished prototype.

## 3. Suggested Technology Stack

Unless an existing repository dictates otherwise, consider:

- Tauri 2 — desktop application framework.
- React — frontend.
- TypeScript — type-safe application development.
- Tailwind CSS — styling and design tokens.
- SQLite — persistent local storage.
- Zustand — shared application state where necessary.
- TipTap — extensible rich-text editor.
- Lucide — consistent interface icons.
- Vitest — unit and integration testing.

Treat this stack as a recommendation rather than an irreversible requirement. Evaluate compatibility before implementation.

Avoid introducing dependencies without a clear purpose.

## 4. Visual Design System

### 4.1 Color Palette

Use the following as initial design tokens:

| Token | Color |
|---|---|
| Main background | #F7F5F2 |
| Sidebar background | #EFEEEA |
| Surface | #FAF9F7 |
| Primary accent | #526358 |
| Secondary accent | #D8DED4 |
| Primary text | #18221E |
| Secondary text | #686D69 |
| Muted text | #91958F |
| Border | #E1E0DB |
| Error | #B65C55 |

Colors may be refined during visual implementation to ensure adequate contrast.

Avoid hardcoding colors directly into individual components. Use semantic design tokens to accommodate future themes.

### 4.2 Typography

Use Inter, Geist or a comparable high-quality sans-serif typeface.

- Page headings: 32–36px.
- Section headings: 18–22px.
- Card headings: 15–17px.
- Body text: 14–15px.
- Supporting text: 12–13px.
- Consistent font weights and line heights.

### 4.3 Spacing and Geometry

- Base spacing system: 4px and 8px increments.
- Card padding: 20–24px.
- Main content padding: 24–32px.
- Component gaps: 16–24px.
- Card corner radius: 12–16px.
- Button corner radius: 8–12px.
- Borders: 1px, low contrast.
- Shadows: minimal or absent.

Use spacing and borders to establish hierarchy rather than relying on excessive background colors.

### 4.4 Interaction Design

- Subtle hover and pressed states.
- Visible keyboard focus indicators.
- Consistent tooltips.
- Short transitions of approximately 120–200ms.
- Respect operating-system reduced-motion preferences.
- Avoid unnecessary animations during routine actions.

## 5. Application Shell

The application should use a persistent desktop shell containing:

1. Left navigation sidebar.
2. Top application toolbar.
3. Main content area.
4. Contextual right sidebar where applicable.

### 5.1 Desktop Window

Support:

- Native or appropriately implemented window controls.
- Minimize.
- Maximize.
- Restore.
- Close.
- Window resizing.
- Remembering previous window dimensions and position.
- High-DPI display scaling.

Avoid implementing nonfunctional decorative window controls.

### 5.2 Responsive Desktop Layout

Target 1920×1080 as the primary design resolution.

Also support:

- 2560×1440.
- 3840×2160 with appropriate display scaling.
- 1366×768.
- Smaller desktop windows.

Suggested layout dimensions:

- Left sidebar: 220–256px.
- Right sidebar: 300–340px.
- Main content: flexible remaining width.
- Top toolbar: approximately 64–80px.

At narrower window widths, allow the right sidebar to collapse and the left sidebar to become compact.

Do not simply scale the entire interface down.

## 6. Left Navigation Sidebar

Display the lowercase application name "cotidie" at the top.

### Primary Navigation

- Home
- Notes
- Journal
- Calendar
- Tags
- Archive

Each navigation item should contain a consistent line icon and text label.

The active destination should use a subtle sage-colored background.

### Favorites

Include a visually separated Favorites section.

Support:

- Favorited notes.
- Favorited journal entries.
- Adding favorites.
- Removing favorites.
- Opening favorited content directly.
- Handling deleted or archived favorite items correctly.

### Bottom Navigation

- Settings

Keep Settings anchored near the bottom of the sidebar.

The sidebar should remain persistent across primary application views.

## 7. Top Application Toolbar

### Global Search

Include a prominent search field with placeholder text:

"Search notes, journals, tags..."

Features:

- Search note titles.
- Search note content.
- Search journal entries.
- Search tags.
- Display categorized results.
- Keyboard navigation.
- Open results directly.
- Ctrl + K shortcut.

Use an extensible search implementation capable of supporting SQLite full-text search.

### Notifications

Include a notification button.

Initially support meaningful application notifications such as:

- Backup completion.
- Backup failure.
- Application errors requiring attention.
- Configured reminders, if implemented.

Do not display fabricated notifications or unread indicators.

### Profile

Include a minimal profile button.

For the initial local-first version, this represents local user preferences rather than an authenticated online account.

## 8. Home Dashboard

The home dashboard is the primary landing page and should closely follow the supplied visual mockup.

### 8.1 Greeting Section

Display:

- Current day and date.
- Time-aware greeting.
- User's preferred display name.
- Supporting introductory text.

Example:

"Good evening, Om."

"Capture ideas, reflect on your day, and keep your thoughts in one place."

Include a restrained landscape illustration featuring muted mountain silhouettes and a soft sun.

The illustration should blend into the background without competing with the greeting.

Keep the artwork replaceable through an independent asset.

### 8.2 Quick Actions

Display two prominent horizontal action cards.

#### New Note

- Primary accent background.
- Note icon.
- Title.
- Short description.
- Directional arrow.
- Creates a new note and opens the editor.

#### New Journal Entry

- Neutral surface background.
- Journal icon.
- Title.
- Short description.
- Directional arrow.
- Creates or opens a journal entry according to the selected journaling behavior.

Both cards must have functional keyboard and mouse interactions.

### 8.3 Recent Notes

Display a dedicated card containing:

- Section icon.
- Recent Notes heading.
- View All action.
- Recently modified notes.
- Note titles.
- Short content previews.
- Relative modification timestamps.

Sort by most recently modified.

Handle empty states without displaying permanent demonstration content.

### 8.4 Journal Highlights

Display a separate card beside Recent Notes.

Each entry should include:

- Date tile.
- Entry title.
- Short content preview.
- Direct navigation to the entry.

Include a View All action.

Use actual stored journal entries.

## 9. Right Contextual Sidebar

### 9.1 Today's Prompt

Include:

- Section heading.
- Quotation icon.
- Daily reflection prompt.
- Refresh prompt button.
- Write in Journal action.

Example prompt:

"What's one thing you're proud of from today?"

Use a curated local collection of prompts initially.

Refreshing should select another prompt.

Selecting Write in Journal should open an entry with the relevant prompt available as writing context.

Keep prompt generation extensible for future integrations.

### 9.2 Your Week

Display:

- Number of notes created this week.
- Number of journal entries created this week.
- Seven-day activity chart.
- Day-of-week labels.

Use actual local database records.

Do not use fabricated statistics.

The chart should remain visually understated and readable.

## 10. Notes Module

Implement a functional note management system.

### Required Features

- Create notes.
- Edit notes.
- Rename notes.
- Delete notes.
- Archive and restore notes.
- Favorite notes.
- Assign and remove tags.
- Search notes.
- Sort notes.
- Automatic saving.
- Creation and modification timestamps.

### Notes Workspace

Use a desktop-oriented workspace with:

- Note list.
- Search and sorting controls.
- Main editor.
- Optional contextual information panel.

The editor should prioritize uninterrupted writing.

### Editor Capabilities

- Headings.
- Paragraphs.
- Bold.
- Italic.
- Underline.
- Strikethrough.
- Ordered lists.
- Unordered lists.
- Checklists.
- Blockquotes.
- Code blocks.
- Links.
- Undo and redo.
- Keyboard shortcuts.

Use an extensible editor document format.

Plan for future support of attachments, embedded media, backlinks and advanced blocks.

## 11. Journal Module

Journal entries should be distinct from general notes while sharing reusable editor infrastructure.

### Required Features

- Create journal entries.
- Edit entries.
- Browse chronologically.
- Select entries by date.
- Optional entry titles.
- Reflection prompts.
- Tags.
- Favorites.
- Automatic saving.
- Archive and restore.
- Delete entries.

### Journal Workspace

Provide a date-oriented writing experience with:

- Entry date.
- Optional title.
- Main writing area.
- Previous and next entry navigation.
- Access to reflection prompts.

Avoid imposing mandatory mood tracking or other structured fields.

Leave room for optional journaling features later.

## 12. Calendar Module

Implement a monthly calendar view.

Features:

- Current month and year.
- Previous and next month navigation.
- Return to today.
- Visual indicators for dates containing journal entries.
- Selecting a date displays associated entries.
- Create a journal entry for a selected date.

Keep the calendar architecture extensible for reminders and future scheduling functionality.

## 13. Tags Module

Support a shared tagging system across notes and journals.

Features:

- Create tags.
- Rename tags.
- Delete tags.
- Assign tags.
- Remove tags.
- Browse content by tag.
- Display associated item counts.

Deleting a tag must not delete its associated content.

## 14. Archive Module

Provide a dedicated archive view.

Support:

- Viewing archived notes and journal entries.
- Restoring archived content.
- Permanently deleting archived content with confirmation.
- Searching archived content.

Archived content should be excluded from normal views unless explicitly requested.

Keep archiving and deletion as separate operations.

## 15. Settings

Organize settings into extensible categories.

### General

- Display name.
- Startup preferences.
- Date formatting.
- Week start preference.

### Appearance

- Theme preference.
- System theme support.
- Editor font size.
- Interface density, if appropriate.

### Editor

- Default writing preferences.
- Automatic saving behavior where configurable.
- Spellcheck preferences where supported.

### Data and Storage

- Local storage information.
- Export data.
- Create backup.
- Restore backup.
- Data management controls.

### About

- Application name.
- Version.
- Relevant application information.

Do not introduce account management, subscription settings or cloud services unless those systems are actually implemented.

## 16. Data Architecture

The application should operate locally without requiring an internet connection.

SQLite is the suggested primary storage system.

### Suggested Entities

- Notes
- JournalEntries
- Tags
- NoteTags
- JournalEntryTags
- Favorites
- UserPreferences
- ReflectionPrompts
- Notifications
- SchemaMigrations

Each content entity should have a stable unique identifier.

Use appropriate fields for:

- Creation timestamp.
- Modification timestamp.
- Archive status.
- Deletion status where applicable.
- Editor document content.
- Searchable plain-text representation.

### Persistence Requirements

- Persistent storage across application restarts.
- Versioned database migrations.
- Transactional writes where appropriate.
- Debounced automatic saving.
- Flush pending edits before closing or switching documents.
- Graceful handling of storage failures.
- Database integrity checks where appropriate.
- Backup and recovery support.

Never silently overwrite user content during a migration.

## 17. Application Architecture

Separate application responsibilities into clearly defined modules.

Suggested source structure:

    src/
      app/
      components/
        ui/
        layout/
        editor/
      features/
        home/
        notes/
        journal/
        calendar/
        tags/
        archive/
        search/
        favorites/
        notifications/
        settings/
      hooks/
      services/
      repositories/
      stores/
      types/
      styles/
      assets/
      utils/
      tests/

    src-tauri/
      src/
      migrations/
      capabilities/

    docs/
      ARCHITECTURE.md
      ROADMAP.md
      DECISIONS.md
      DEVELOPMENT.md

Adapt this structure to the selected framework and actual project requirements.

### Architectural Rules

- Keep business logic separate from UI components.
- Keep database access behind a repository or service layer.
- Avoid duplicating editor logic between notes and journals.
- Use reusable UI primitives.
- Maintain clear feature boundaries.
- Avoid unnecessary global state.
- Use typed interfaces.
- Avoid monolithic components.
- Do not introduce speculative abstractions without practical value.

## 18. Security and Privacy

- Local-first by default.
- No mandatory authentication.
- No telemetry without explicit approval.
- No external transmission of journal or note content.
- Apply least-privilege desktop permissions.
- Validate frontend-to-native commands.
- Sanitize imported or rendered external content.
- Avoid executing arbitrary HTML or scripts.
- Do not store secrets directly in source code.
- Clearly document whether local data is encrypted.

Do not claim encryption or security capabilities that have not been implemented.

## 19. Performance and Accessibility

### Performance

- Fast application startup.
- Responsive navigation.
- Smooth typing without unnecessary re-rendering.
- Efficient database queries.
- Lazy-load expensive modules where beneficial.
- Support large collections of notes and journal entries.
- Avoid unnecessary background processing.

### Accessibility

- Keyboard-accessible navigation.
- Visible focus states.
- Appropriate semantic markup.
- Accessible icon-only controls.
- Sufficient text contrast.
- Reduced-motion support.
- Predictable tab order.

## 20. Production Quality Requirements

The application must include:

- Empty states.
- Loading states where necessary.
- Error states.
- Destructive-action confirmations.
- Functional navigation.
- Persistent user preferences.
- Reliable automatic saving.
- Consistent component styling.
- Useful keyboard shortcuts.
- Database migrations.
- Build and installation documentation.
- Automated tests for critical functionality.

No dead buttons, placeholder navigation, simulated persistence or fabricated analytics in the production build.

Development fixtures must be isolated from real user data.

## 21. Development Phases

### Phase 1 — Foundation

- Inspect repository.
- Establish technology stack.
- Configure desktop runtime.
- Create application architecture.
- Implement design tokens.
- Establish reusable UI primitives.
- Implement application shell.
- Configure database and migrations.
- Establish testing infrastructure.

### Phase 2 — Home Dashboard

- Sidebar.
- Toolbar.
- Greeting and landscape artwork.
- Quick action cards.
- Recent notes.
- Journal highlights.
- Daily prompt.
- Weekly activity chart.
- Responsive desktop layout.

### Phase 3 — Core Writing Experience

- Notes module.
- Journal module.
- Shared editor.
- Persistent content.
- Automatic saving.
- Favorites.
- Tags.

### Phase 4 — Organization

- Calendar.
- Global search.
- Archive.
- Sorting.
- Filtering.
- Content navigation.

### Phase 5 — Settings and Reliability

- User preferences.
- Appearance.
- Notifications.
- Export and backup.
- Recovery behavior.
- Error handling.

### Phase 6 — Production Polish

- Visual comparison against reference mockup.
- Performance testing.
- Accessibility testing.
- Persistence testing.
- Desktop window behavior.
- Packaging.
- Documentation.
- Final user acceptance review.

## 22. Future Development Roadmap

The following are potential extensions, not requirements for the initial release:

- Markdown import and export.
- Advanced Markdown editing.
- Notebook and folder hierarchies.
- Backlinks and bidirectional links.
- Knowledge graph.
- Templates.
- Daily notes.
- Mood tracking.
- Habit tracking.
- Journal analytics.
- Writing goals.
- Custom dashboard widgets.
- Drag-and-drop organization.
- Attachments and embedded media.
- Version history.
- Multiple workspaces.
- Optional cloud synchronization.
- Encrypted vaults.
- Plugin architecture.
- AI-assisted organization.
- Additional themes.
- macOS and Linux support.

Design the core application so these features can be introduced incrementally.

Do not implement these prematurely or add nonfunctional interface elements advertising them.

## 23. Open Product Questions

Codex must ask the user for clarification on the following decisions before finalizing the affected functionality.

### Question 1 — Journal Entry Model

Should users have:

- One journal entry per day?
- Multiple independent entries per day?
- One daily page containing multiple timestamped writing sections?

### Question 2 — Editor Philosophy

Should the editor primarily behave like:

- A conventional rich-text document editor?
- A Markdown-first editor?
- A block-based editor similar to Notion?

### Question 3 — Data Ownership

Should notes be stored exclusively in SQLite, or should users also have access to a directory of individually readable Markdown files?

### Question 4 — Privacy

Should the initial release include password protection or encrypted local storage, or should these be reserved for a later release?

### Question 5 — Appearance

Should dark mode be fully implemented in the initial release or introduced after the light theme is finalized?

### Question 6 — Organization

Should folders and notebooks eventually become the primary organizational structure, or should the application remain predominantly tag-based?

### Question 7 — Desktop Behavior

Should closing the application terminate it completely or optionally minimize it to the system tray?

### Question 8 — Distribution

Is the initial target personal use, public distribution, or a future commercial product?

This affects packaging, licensing, updates and distribution requirements.

## 24. Instructions for Codex

- Treat this document as the product specification.
- Treat the supplied mockup as the visual reference.
- Inspect existing code before modifying it.
- Preserve working functionality.
- Do not silently replace the chosen architecture.
- Document consequential technical decisions.
- Ask questions when decisions affect data ownership, security or long-term architecture.
- Continue independent work where unresolved questions do not create blockers.
- Do not implement all development phases in a single uncontrolled pass.
- Validate each phase before proceeding.
- Maintain a record of completed and pending work.
- Update documentation as implementation evolves.
- Do not declare the application production-ready until the relevant acceptance criteria have been verified.

## 25. Definition of Done

The initial release is complete when:

- All primary navigation destinations function.
- The home dashboard closely matches the supplied reference.
- Notes and journal entries can be created, edited, organized and retrieved.
- User content survives application restarts.
- Search, favorites, tags, calendar and archive operate on real data.
- Settings persist.
- Backup and recovery behavior is verified.
- Desktop resizing and window controls work.
- Critical tests pass.
- The application can be packaged for Windows.
- Remaining limitations are documented.
- Outstanding product decisions have been resolved or explicitly deferred by the user.