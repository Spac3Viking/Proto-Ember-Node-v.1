# Pass 04 — Portable Core Architecture

The smallest useful Ember Node lets someone write, keep a record, leave with
a readable copy and continue elsewhere. This pass implements that loop for
one note at a time. It requires no account, model, network API or desktop data.

## Try the preview

Use the desktop server's `/portable/` path or serve the static files alone.
For example, from the repository root with Python installed, run
`python -m http.server 8080 --bind 127.0.0.1 --directory public` and open
`http://127.0.0.1:8080/portable/`. The static example never starts the desktop
backend. Keep the same browser profile and URL to find saved notes again.

For a separate static distribution, preserve this relative layout.

```text
style.css
ember-node-icon.png
portable/
    index.html
    notebook.css
    core.js
    storage.js
    notebook.js
```

Serve only these assets for a standalone deployment. The desktop homepage
still uses its existing server. A local static server works without internet.
Once loaded, the notebook also works disconnected. Reloading still requires
the static files to be available. Installable offline launch is a later pass.

## What stays where

| Action | Result |
| --- | --- |
| Write or edit | The draft lives in the open page. Save before switching apps or closing the tab. Mobile browsers may discard pages without warning. |
| Save in browser | Commit a new record or revise the selected note in IndexedDB. The most recently saved note reopens on startup. |
| Download .md | Write the current body, including unsaved edits, as UTF-8 Markdown. The title supplies the suggested filename. This leaves browser storage unchanged. |
| Open file | Read a local UTF-8 .md or .txt file into a fresh draft. A later save creates a new record even if the name matches. The original file stays untouched. |

The preview accepts up to 2 MiB per saved or opened note. Text is displayed
literally. Line endings normalize to LF. Filenames may be shortened or sanitized.
The file contains no browser IDs, edit history, other notes or hidden context.
It is unencrypted. Choose a private destination and verify a downloaded copy
before clearing storage. A single download does not back up the whole notebook.

Browser data is scoped to the profile and origin (scheme, host and port).
Different paths on one origin share a trust boundary. Keep personal records
off public repositories and isolate production hosting from unrelated scripts.
Clearing site data, private browsing or storage eviction can remove records.
The notebook issues no network requests for note data. Its page policy blocks
network connections and form submissions. Browser extensions and device-level
backup or synchronization remain outside the app's control.

## Implementation boundaries

- **Session** owns the working text and title. `core.js` defines file decoding,
  naming and revision rules without DOM, server or database dependencies.
- **Local persistence** lives in `storage.js`. The `ember-portable` database
  stores notes by generated ID. The list reads index keys only. A transaction
  checks the expected version before writing and reports success after commit.
  Saving a note never promotes it to Hearth memory.
- **Threshold** begins with user-selected files. `notebook.js` connects the
  editor, storage and file picker. The browser can still download the current
  text when storage fails. Future AI handoffs should require explicit selection
  and review on both export and return.

Desktop APIs, conversation files, instructions and installer behavior remain
independent. No migration runs. A desktop Markdown export can be read as text
within the size limit. It will not reconstruct a conversation.

## Field checks

1. Open the preview in a clean profile. Disconnect after load. Write a note
   with multiple lines and symbols. Save, then download it.
2. Restore access to the static files and reload. Verify the saved text.
   Open the download in another profile and save. Open it again and verify
   that a second save creates a separate note.
3. Edit one note in two tabs. Save the first, then the second. Verify that
   the second tab preserves its draft and reports a conflict.
4. Try invalid UTF-8 and an oversized file. Existing edits should survive.
   With IndexedDB blocked, verify that downloading still works.
5. Before claiming device support, repeat on a physical phone and Raspberry
   Pi 4. Check the onscreen keyboard, file picker, downloads, memory usage
   and a cold start without internet.
