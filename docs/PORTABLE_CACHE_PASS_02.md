# Portable Pass 02 review

This local branch builds on Pass 01. Run `node scripts/build-portable.js`
and serve `dist/portable` on an unused localhost port. Keep the published
installation and private caches separate while testing.

## Write and connect

Use **New note** for a blank page or **Templates** for a fresh Markdown
draft. The Spiral, Field observation, Maintenance record, After-action
report and Apprentice exercise copy ordinary text. All prompts are editable.

In a note, **Attach** (or **Links** when populated) opens the link list.
Choose a saved note or image. Importing a text or Markdown file saves a
separate note immediately and adds a link to the parent draft. Choose
**Done** and save the parent to persist its links. A discarded parent draft
leaves the imported note available. Imports use UTF-8 text with normalized
line endings and preserve the source filename and extension. Individual
downloads use the current title. Original files on disk remain unchanged.

In Field Atlas, pick a point and choose a symbol and named color. The dot
is amber by default. Markers, the five Spiral elements and Elder Futhark
expand separately. Use the pin list to reach overlapping points or read
symbol names if a glyph is missing. Link several notes or images. Appending
a copy instead puts independent text into the pin. Choose **Save pin**.

Follow a link by pressing its arrow and title. **Back** returns through
the chosen path, including an open pin, pan, zoom and unsaved source draft.
The path is in memory. Finish drafts before switching caches or closing the
app. The handoff editor takes only explicitly selected text. Links, source
filenames, markers and other records are outside the handoff.

**Unlink** preserves the record. Deleting a referenced record prompts with
the affected saved links. These remain visible as missing until unlinked.
They never recursively delete other records.

## Exchange

Version 2 ZIPs use note and image IDs scoped to the cache. A link is
`note:7` or `image:7`. Each record is stored once. Imported text uses
`notes/<id>.txt` or `notes/<id>.md`. Marker group, character, readable name
and color travel in the Atlas file. README.md includes relative links.
Restoring a cache reserves missing IDs to prevent accidental reassignment.
Earlier Pass 01 apps cannot load version 2 ZIPs. The new reader still
opens version 1 ZIPs and legacy JSON. Existing unstyled pins display as dots.

## Verification

Run `node node_modules/jest/bin/jest.js --runInBand --silent` with an
isolated profile. The browser checks use `node scripts/check-portable-cache.js`
with Edge and playwright-core on NODE_PATH.

The fictional Homestead demonstration starts in Creek valley. Open the
amber rune and choose the Homestead yard link, then the green workshop
rune, violet panel diamond and blue label diamond. Open **Links** on
Panel inspection to read the Field slip. Follow Back to retrace the route.
Try renaming the slip, editing a pin and exporting to a fresh profile.

Verified in isolated Windows Edge profiles with mobile emulation. Physical
iPhone glyph coverage, touch, Files exchange and installed offline restart
remain pending. The Pass 01 storage and recovery limits still apply.

Rune and element labels come from Green Fire Archive's symbolCategories.
Template text comes from Jake's Ember Node Portable handoff, CC BY-NC-SA 4.0.
