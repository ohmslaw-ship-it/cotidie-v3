# Notes review

Use the Windows executable for persistent writing. Browser development stores changes in memory until refresh. The browser production build has no writable repository.

## Everyday use

- Choose New Note on Home or in Notes. A blank note is created immediately. Enter a title, then press Enter to write. A save starts after 550 ms without edits or after two seconds of continuous changes under normal scheduling. Switching notes, leaving Notes, closing the window and quitting from the tray wait for pending imports and saves. Large collections use 100-row pages. Filters search all rows.
- Use the star to add or remove a favorite. Use Add tag and press Enter to assign a tag. Select a tag chip to remove it. Tag names match without regard to case and retain display capitalization. See [Tags](TAGS.md) for deletion, recovery and organization.
- Choose Move to… in the note menu. Enter or select a notebook and optionally one folder inside it. Clear the notebook to return to unfiled notes. Names exist while used by notes. There is no separate tree of empty folders. Filter by notebook, folder, tag and favorites. Local search includes organization names. Global search covers titles, text and tags.
- Archive hides writing from active lists. Delete moves it to Trash. [Archive & Recovery](ARCHIVE.md) restores the previous state with tags, location and favorite preserved. Permanent deletion requires confirmation in Trash. Weekly creations include archived notes and exclude Trash. Use Note actions → Calendar date… to manage a [Calendar](CALENDAR.md) assignment.
- Use Insert image for PNG, JPEG, GIF and WebP. Attach file embeds other files as downloadable content. Each file may be up to 8 MiB, with 12 MiB total per note. Select media and use Delete or Backspace to remove it. Downloaded copies leave the protected database. Web links accept HTTP and HTTPS. Use Edit link to inspect or change an address. The editor does not navigate to external sites.
- Collapse the list for more space. Focus mode also hides the shell. Escape exits focus mode.

## Keyboard

| Keys                      | Action                                            |
| ------------------------- | ------------------------------------------------- |
| Ctrl+N                    | Create and open a note                            |
| Ctrl+S                    | Flush pending note edits                          |
| Ctrl+K                    | Open Quick Search over the current workspace      |
| Up / Down, Home / End     | Move focus within the collection                  |
| Enter / Space             | Open the focused row                              |
| Ctrl+F                    | [Find and replace](SEARCH.md) in the current body |
| Ctrl+B / I / U            | Bold, italic or underline in the body             |
| Ctrl+Shift+S              | Strikethrough                                     |
| Ctrl+Alt+1 / 2 / 3        | Heading level                                     |
| Ctrl+Shift+7 / 8 / 9      | Numbered, bulleted or task list                   |
| Ctrl+Shift+B / Ctrl+Alt+C | Quote or code block                               |
| Ctrl+Z / Ctrl+Shift+Z     | Undo or redo in the current editor                |
| Tab / Shift+Tab           | Nest or unnest supported list items               |

## Storage and recovery

The status distinguishes unsaved changes, file insertion, saving, retrying and confirmed saves. A failed file insertion stops an overlapping switch or close. Reinsert the file after correcting the problem. A failed Quit returns to the draft. Retry workspace keeps the editing session but can reset selection and undo. See [Reliability](RELIABILITY.md) for forced termination limits.

Windows DPAPI protects note payloads under the signed-in Windows account. No separate app password or lock is provided. An unlocked session can read notes. SQLite schema, random IDs, revisions, row counts and approximate payload lengths remain visible. Account key loss may make notes unreadable permanently. There is no in-app key recovery, backup or export yet. A copy of the database alone is insufficient for portable recovery.

On save failure, keep the window open and retry. Save as copy creates a separate record if another process changed the original. Reopen the app to refresh external changes. Remove large content if necessary. The encoded summary and body are limited to 8 and 24 MiB respectively. Neither retry nor duplication can resolve a full disk. Forced termination, power loss or a renderer crash can lose changes since the last successful write.

## Extension points

Journal, daily pages and templates can mount DocumentEditor with a document key, validated content, edit callback and import tracker. Give each independent editor its own Autosave and lifecycle owner. Tabs and split views need per-document coordination before concurrent editing. Add future node types, internal references and backlinks through the extension list and validator. Use serialization boundaries for Markdown or export. Revisions guard writes and do not provide version history. Future history or external media storage needs its own tested migration.
