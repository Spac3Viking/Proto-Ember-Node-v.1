# Pass 06 — Portable notebook backup

The backup unit is one IndexedDB notebook in one browser profile. The app
reads all saved notes in a single transaction. Pending edits must be saved
first. This includes notes saved before the update. No database migration,
desktop service, AI, account or network connection is required.

## File contract

The UTF-8 JSON envelope contains `data` and `sha256`. Version 1 uses
`data.format = "ember-node-notebook"`, numeric `data.version = 1`, an ISO
`data.created` time and a `data.notes` array. Each note includes its source
ID, title, text, millisecond update time and revision number. The lowercase hex
checksum covers the UTF-8 encoding of `JSON.stringify(data)` in original key
order. It detects accidental changes. It provides neither encryption nor proof
of origin. Keep the original file unchanged and use a trusted source.

The reader checks the file size before reading it. Both directions enforce
a 64 MiB file limit. Individual note bodies retain their 2 MiB limit.
Processing uses memory for the complete snapshot. A large notebook can require
more memory than a phone has available. Verify the download on another device
before relying on it. A failed or oversized export never silently drops notes.

## Restore behavior

The file is validated before confirmation. Restore takes a write lock, reads
the destination and compares exact title, text, revision and update time.
Repeated identical notes are counted so intentionally separate copies survive.
New records receive local IDs. The transaction only adds records, with no
updates or deletions. A failed write rolls back the entire batch.

This is an additive restore. If you edit a restored note and import the
original again, you keep both versions. A backup is a snapshot, not a sync
connection. Browser data can still be cleared or evicted.

## Acceptance checks

- Save multiple notes including Unicode and repeated titles. Edit one, export
  offline and restore into a clean profile. Reload offline and verify the text.
- Restore twice and check the count. Repeat in a notebook with unrelated notes
  and colliding IDs. Confirm that local writing stays intact.
- Cancel confirmation, try a damaged file and simulate an aborted write after
  one insertion. Compare destination contents before and after each attempt.
- Confirm that unsaved edits block backup and restore, and that Markdown export
  still works independently.
