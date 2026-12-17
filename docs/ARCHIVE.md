# Archive & Recovery

## Using the workspace

Open **Archive** in the sidebar. Use Left, Right, Home and End on the tab strip. Select a title for details or use its action menu. At 1050 CSS pixels and below, preview replaces the collection until **Back to list**. The checked set and preview are independent. **Select all on page** covers up to 48 visible results. Changing filters, sorting, pages or tabs clears the checked set.

| Collection   | Restore                                                 | Other action                                          |
| ------------ | ------------------------------------------------------- | ----------------------------------------------------- |
| Archived     | Reopens access through Notes or Journal                 | Move to Trash                                         |
| Trash        | Returns to the previous state, including Archive        | Delete Permanently                                    |
| Deleted Tags | Reconnects surviving linked documents across all states | Delete Permanently removes the tag and its links only |

Use the editor action menu to archive or move active writing to Trash. Pending writing and media must finish saving first. If the editor cannot save, retry or save a copy. Avoid closing the app with unsaved writing. Editing and ordinary navigation only operate on active documents.

- Search uses the protected summary text, title, entry date and current tag names. Tag search uses names and descriptions. The detail pane shows up to 10,000 plain-text characters and a whitespace-based word count. Formatting and embedded files remain in the protected body and return in the editor after restoration.
- The contextual action applies to the previewed item. Batch controls apply only to checked rows. A permanent deletion dialog names the item or gives the selected count. It requires typing DELETE for ten or more items or the entire document Trash, including a single final item. Escape or Cancel returns to the invoking control.
- Multiple journal entries can share a date. Restoration preserves each ID, original date and prompt. There is no date conflict to resolve.
- Normal tag creation reserves deleted names. If a catalog already contains a matching active name, restore that deleted tag individually under a different name. Neither tag is merged. A batch with a conflict does not commit. The 100-active-tags limit still applies to each linked document. Remove an existing assignment before retrying if necessary.

## Data and privacy

[Migration 007](../src-tauri/migrations/007_recovery.sql) advances the reader version and creates a checked singleton for retention days. The upgrade leaves document and tag bytes alone. Older readers reject the upgraded database. Close older processes including tray instances first. Never reset a library after an upgrade or DPAPI error.

[Native transitions](../src-tauri/src/notes/recovery.rs) validate the requested action against the stored state, ID and expected revision. Each batch commits once. Every non-purge transition advances the row revision and protects the updated summary again. The optional lifecycle object records the encrypted body's revision, the archive and Trash times in epoch milliseconds and whether Trash came from Archive. The unchanged body is verified against its ID and protected body revision on open. The next ordinary save rebinds both envelopes to the new revision. An inactive or stale editor cannot save over the record. No separate favorite, attachment or full-text search table exists.

Earlier document writers did not store separate event times or prior state. Legacy dates display as unavailable, and legacy Trash restores to active. A prior modification timestamp overwritten by an older writer cannot be reconstructed. Deleted tags already use their last change time for deletion. Restoring rechecks linked IDs and skips missing and duplicate relationships. Permanent document removal deletes the row and prunes active and deleted tag links under a catalog version check in the same transaction. A stale catalog aborts the purge. Tag removal never deletes writing.

The committed Session snapshot drives the lists, search, Calendar, favorites and counts. Home weekly creation activity includes archived writing and excludes Trash. Active tag counts exclude both. The existing startup path decrypts all summaries and one catalog in memory. Recovery reuses those summaries and never loads all media. IDs use the existing primary key. Adding a plaintext status or time index would disclose private activity. Profile large encrypted collections before changing that tradeoff.

Permanent deletion ends recovery through cotidie. SQLite pages and journals, backups, memory, filesystem snapshots and OS storage can retain data. DPAPI is scoped to the Windows account. No forensic erasure, independent lock, portable backup or account-key recovery is provided. Review these constraints during Phase 13.

## Retention handoff

Indefinite retention is the default. The saved value is read at startup. Zero means never, with 30, 60 and 90 days supported by the schema and [candidate calculation](../src/features/archive/retention.ts). Unknown or future dates do not qualify. The calculation is advisory. Phase 7 includes no write control, cleanup trigger or polling. Recoverable tags have no automatic expiry.

Phase 8 should show the impact on older Trash before saving opt-in consent, including the count at risk. Recheck the persisted policy, trustworthy time, current revisions and deletion cutoffs before local cleanup. Pause on clock anomalies. Reuse the transactional purge path, handle restart and repeated runs, and leave active writing, Archive and tags untouched.

## Review record

The [five screenshots](review/screenshots/archive/) use the actual React workspace with disposable browser samples, reduced motion and a simulated local clock at 1440×900. They show [Archived in Quiet Sage](review/screenshots/archive/archived-quiet-sage.png), [Trash in Lunar Stillness](review/screenshots/archive/trash-lunar-stillness.png), [Deleted Tags in Soft Dawn](review/screenshots/archive/deleted-tags.png), [confirmation in Amber Dusk](review/screenshots/archive/permanent-delete-confirmation.png) and [empty Archive](review/screenshots/archive/empty-archive.png).

- Edge automation exercised note and journal archiving, active and archived deletion, restoration to Archive, multi-item restoration, tag recovery and purge, single and bulk permanent deletion, type and tag filtering, action menus, keyboard tabs, confirmation cancellation and focus return. Checked widths 760, 1024, 1121, 1366, 1440 and 1920, including the narrow panel switch. Compared Home with the original reference and retained the existing atmosphere and text wordmark.
- Isolated Windows WebView2 checks exercised restart with archived writing in Trash, restoration through Archive back to Notes, a surviving embedded file, tag counts and confirmed deletion. The test harness uses a dedicated profile. No owner library was opened.
- Automated frontend and Rust tests cover conflicts with synthetic catalog data, same-day journal restoration, failed saves, selection, search, favorites, retention dates, migration, stale revisions, invalid transitions, preserved rich text and ciphertext, bulk rollback and link cleanup.
- Remaining review includes human keyboard and screen-reader use, scaled physical monitors, large real encrypted libraries, forced shutdown and simultaneous Windows processes. There is no live refresh across processes. Reopen after another process changes data. Browser validation does not establish native persistence.
