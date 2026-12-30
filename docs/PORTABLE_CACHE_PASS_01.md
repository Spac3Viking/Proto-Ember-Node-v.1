# Portable cache · Pass 01 review

Local preview based on merged main b62a8c3. The desktop launcher, desktop
storage and root web application are unchanged. The master artwork was
supplied as ember-node.png in Jake's handoff. The Portable PNGs are direct
resizes. The introduction adapts the Green Fire Archive and Jake handoff
(CC BY-NC-SA 4.0). Cache authors specify their own terms.

## Try the build

Run `node scripts/build-portable.js` and serve only the generated static
assets on an unused loopback port. For example, run
`python -m http.server 43871 --bind 127.0.0.1 --directory dist/portable`.
Use a new browser profile and disposable records. Make a separate copy of
important records before testing any upgrade.

1. Open the site and wait for Ready offline. Start typing, open Info with
   the glyph and press Escape. The draft and workspace should remain.
2. Save a note, add a picture and a pin, then return to Notebook. Name the
   collection in Cache Info. Download the ZIP from Save Cache. Extract a
   copy and read README.md, a note, the saved image and its pin data.
3. Try New Cache, cancel and check the original. Repeat, review the warning
   and verify your download before confirming. Check the new empty state.
4. Close and reopen offline. Recover previous to return to the first cache.
   Recovery swaps the current and previous snapshots. Each confirmed switch
   replaces the single recovery slot. It is local and excluded from exports.
5. Load the ZIP on a second profile. Compare note titles, text, image credits
   and pin positions. Old version 1 and 2 JSON backups can also be loaded.
   This replaces the cache. It never merges two collections.

## Architecture and limits

The app shell worker still waits for old clients to close. IndexedDB v3
keeps the existing note and image stores and adds a state store for identity,
revision, generation and one recovery snapshot. Existing pins receive UUIDs.
The update runs in an IndexedDB upgrade transaction. There is no automatic
file conversion. Old app versions cannot open the upgraded DB. Drafts stay
in the open page. Save edits before closing or switching. A stale tab needs
a reload after another tab switches cache. Download any draft first.

A switch validates the candidate before showing it. Confirming checks the
revision under the write lock. One transaction saves the outgoing records,
replaces the active records and advances the generation. The previous cache
must fit alongside the incoming one. A failed transaction rolls both back.
The recovery slot does not protect against clearing site data or losing a device.
A download request cannot prove the file was written.

ZIP is provisional for local evaluation. The writer uses uncompressed ZIP32
with CRC-32, fixed ASCII paths, no extras, directories, encryption or comments.
The reader expects that exact profile and rejects rewritten or compressed
archives. Keep the original ZIP. Use an extracted copy separately. Limits are
64 MiB for the whole file, 4096 entries and 2 MiB per note or pin body. A ZIP
checksum detects damage, not authorship. Treat other people's files as private
untrusted material. Processing and replacement use full in-memory snapshots.

- cache.json holds identity, timestamps, record descriptors, IDs and paths.
- notes/<id>.md holds the UTF-8 body. Titles are labels only.
- images/<id>.png or .jpg holds the bytes already saved by the Atlas. These
  may be resized or recompressed relative to the original camera file.
- atlas/<id>.json contains pin IDs, names, categories, text, coordinates and
  units. X increases right and Y down from the displayed top left.
- README.md is a generated reading aid. It is never parsed to restore data.

## Evidence

Edge 159.0.4402.78 on Windows, isolated profiles, GPU disabled, no model.
The initial 345 tests passed. The baseline saved and reloaded an offline note,
image and pin and restored its JSON file in a second profile.

One indicative browser run using identical saved content. Times cover encode
and decode in milliseconds, excluding file dialogs, image decoding and disk
commit. The legacy JSON format has no collection metadata.

| Fixture | Stored image bytes | JSON bytes | JSON write/read | ZIP bytes | ZIP write/read |
| --- | ---: | ---: | ---: | ---: | ---: |
| Empty | 0 | Unsupported | — | 847 | 1/1 |
| Note and 192 × 192 PNG with pin | 42,474 | 57,115 | 3/1 | 44,352 | 3/4 |
| Note and six 1600 × 1200 synthetic JPEGs with pins | 9,500,862 | 12,669,408 | 226/224 | 9,506,535 | 219/505 |

ZIP kept the image-heavy file about 25% smaller and readable independently,
with a slower decode. Heap deltas fluctuated with garbage collection. Peak
memory remains unverified. A separate 9,550,653-byte transfer included a
rotated EXIF 6 portrait and six landscape JPEGs. Offline download, reload,
image bytes and pin restoration passed. Windows ZIP tooling and adm-zip
opened the generated file independently.

The service-worker upgrade kept the edited page open until closed. After
saving or discarding the draft, offline reopen retained records and pin
positions. Small-screen layout checks used emulation. Interrupted writes,
stale tabs, corrupt and oversized files, cancellation and simulated quota
failure were checked. Edge accepted writes despite a quota override.
Physical disk exhaustion was not demonstrated.

Run `node node_modules/jest/bin/jest.js --runInBand --silent` with isolated
home and temporary directories. For the browser regression run
`node scripts/check-portable-cache.js` with playwright-core available on
NODE_PATH and Edge installed. It uses a disposable origin and test records.

## Still pending

On an installed iPhone verify the glyph, launch icon, airplane-mode restart
with Wi-Fi off, camera orientation, save to local Files, independent extraction,
file selection, cancellation, low storage, recovery and a full phone reboot.
Keep the live JSON workflow until that review. No Pass 02 features are included.
