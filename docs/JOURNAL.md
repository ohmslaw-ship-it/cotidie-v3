# Journal

Use the Windows app for persistent writing. The browser development preview keeps edits in memory. Reloading it discards them.

## Writing and browsing

All Entries uses 100-entry pages for long histories. The current entry, previous and next actions and date picker still use the complete active history. See [Reliability](RELIABILITY.md) for the shared save, import and retry behavior.

- New Journal Entry on Home creates an entry for today. Write in Journal carries the visible Home prompt. Inside Journal the new entry button uses the selected date, including past dates. Each explicit creation saves a blank entry. Browsing alone creates nothing.
- Select a day to open its most recently created active entry. Dots mark days with active entries. The solid selection and outline for today are independent. Arrow keys move by day or week. Home and End move to week boundaries. Page Up and Page Down move by month, Shift with either moves by year. Enter or Space selects. Calendar preferences below the list changes the first weekday here and on Home.
- Choose another entry on the same day from the numbered selector. Previous Entry goes older and Next Entry goes newer. View All expands the four most recent entries into the complete list. Home highlights use recent modifications. Your Week counts active and archived documents by actual creation time, even for backdated writing.
- Titles are optional. Enter in the title moves into the body. See [Notes](NOTES.md) for formatting shortcuts, attachments, storage limits and save recovery. Ctrl+S flushes pending edits. Ctrl+N remains the global new note shortcut.
- Use the entry menu to change date, favorite, manage shared tags, duplicate, archive or move to Trash. [Archive & Recovery](ARCHIVE.md) offers read-only previews and previous-state restoration. Entries keep their date, even when another entry already exists on that date. [Search](SEARCH.md) includes complete saved text, titles, dates, prompts, active tags and attachment names. Ctrl+F finds and replaces text in the active entry. A duplicate starts with the same date, document, tags and prompt context, a new identity and no favorite.
- Home remembers a manually refreshed prompt through the local day. Refresh inside an entry changes only its prompt. Dismiss hides it for that entry until Restore prompt. New entries for other dates start without a prompt. Add prompt opts into current context. Historical entries show only their saved context. Prompt changes leave the writing untouched.

## Privacy and limits

Journal uses the existing Windows account DPAPI boundary and SQLite database. An unlocked session can read the writing. There is no independent password, backup, export or account key recovery. Loss of the Windows keys can make the writing inaccessible. The week start, date and index of a Home prompt refresh, IDs, revisions and approximate sizes are visible database metadata. Journal dates and associated prompts are inside protected summaries.

On failure keep the window open and retry. Save as copy preserves a conflicting draft under a new ID. Forced termination can still lose uncommitted changes. Use the current desktop build after migration. Earlier builds reject newer database versions.

[Settings](SETTINGS.md) controls shared writing styles, Journal prompt visibility, daily reminders and whether to start on today or the last active entry. Hiding prompts does not detach existing entry context. Multiple entries per day remain supported.
