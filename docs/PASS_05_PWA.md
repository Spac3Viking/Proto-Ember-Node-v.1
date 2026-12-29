# Pass 05 — Offline notebook

The [live notebook](https://spac3viking.github.io/Proto-Ember-Node-v.1/)
uses the Pass 04 editor and IndexedDB store. The manifest, start URL, service
worker and cache all follow the project path. The desktop root and local
`/portable/` preview do not register the Pages worker.

## Build and verify

Run `node scripts/build-portable.js` from the repository root. Serve
`dist/portable` on localhost, for example with
`python -m http.server 8080 --bind 127.0.0.1 --directory dist/portable`.
Use HTTPS for remote testing. Opening the file directly will not install it.

1. In a fresh profile, open the app online and wait for **Ready offline**.
2. Install using the browser menu. Launch from the icon online once. Confirm
   readiness and save a disposable note.
3. Close the app, disconnect, reopen and verify the note. Edit, save and
   relaunch. Download Markdown and reopen it as a new copy.
4. Repeat on a real phone. Check the keyboard, file picker, Downloads or Files
   destination and whether the standalone app shares browser storage.

## Publishing and updates

GitHub Pages serves the root of the dedicated `gh-pages` branch. Source pushes
do not deploy automatically. To update, check out that publishing branch in
a separate clean worktree. Run the build from a reviewed source checkout and
copy only its fresh output (including `.nojekyll`) to the publishing root.
Review the file list for stale assets before committing and pushing that branch.
Never publish the whole repository, working data or a personal backup.

The build derives the worker version from the shell and worker code. A new
worker caches every listed asset before activation. Close all notebook windows
after an online visit to let an update take effect. A failed install leaves
the prior worker in place. Activation removes only earlier caches for this
notebook scope. No notes or user-selected files enter the service worker cache.

**Ready offline** indicates an active worker. Devices can later evict site data.
Downloaded Markdown is unencrypted and contains the current note only.
For a complete portable notebook copy, use [Pass 06 backups](PASS_06_BACKUP.md).
GitHub Pages projects under the same host share an origin. Service worker
scope does not isolate browser storage from other code on that origin.
Use test content and keep independent copies of important writing.
