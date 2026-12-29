# Pass 07 — Field Atlas

## Mark up a scene

Choose **Field Atlas → Add image**. A photograph, diagram, photographed sketch
or exported map works equally well. Select an image from the list to revisit it.
You can enter the creator or attribution in **Image details**.

1. Tap a feature, give the pin a name and optionally choose or type a category.
2. Write a field note or append a copy of a saved notebook entry. The copy is
   independent. Editing either note leaves the other one alone.
3. Choose **Save pin**. Open a pin again from the image or the numbered list.
   The list also reaches overlapping pins. Removing an image removes its pins
   and field notes after confirmation.

Positions are fractions of the oriented image width and height. Zoom and screen
size do not affect them. No GPS or map provider is required.

## Storage and transfer

The browser accepts JPEG, PNG and WebP up to 16 MiB each. It saves a static
rendering with the long side limited to 4096 pixels. The saved image can be
recompressed. Keep original artwork separately. Each field note supports
up to 2 MiB of UTF-8 text.

The existing IndexedDB database upgrades to version 2, preserving the notes
store and adding a maps store. Each image owns its credit, pin coordinates,
categories and field notes. Stale edits from other tabs are rejected.

**Back up all** takes one snapshot of both stores. The version 2 JSON file
contains embedded image data and is unencrypted. Review the counts before
downloading. The 64 MiB limit applies to the whole encoded file. Base64 adds
roughly one third to the stored image bytes. Check backup size as you add
large images. Oversized backups fail as a whole. No images are silently omitted.

Restore reads both Pass 06 and Pass 07 files. It checks the checksum, records,
pin coordinates and image decoding before confirmation. Both stores commit
together. Repeated matching revisions are skipped. Changed image revisions
are kept as separate copies, each with its own pins. Earlier apps cannot
read version 2 files.

## Field checks

- Open the installed app online once, close all its windows and relaunch.
  Confirm that existing notes remain visible.
- Disconnect. Import two images, add pins at recognizable points, zoom,
  pan, rotate and reopen. Verify the feature under each marker.
- Transfer the backup to a different profile. Check both images, credits,
  pin labels and notes after an offline relaunch. Restore again and check counts.
- Test a Pass 06 file and an interrupted restore. Ensure existing records survive.
