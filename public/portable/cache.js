'use strict';

(() => {
    const identity = field('identity');
    const dialog = field('cache-dialog');
    const link = field('save-backup');
    const decision = field('protection');
    const feedback = dialog.querySelector('[role="alert"]');
    let expected, next;

    for (const [key, values] of [['type', cacheFormat.types], ['classification', cacheFormat.classifications]]) {
        const select = field('meta-' + key);
        select.add(new Option('Optional', ''));
        for (const value of values) select.add(new Option(value, value));
    }

    const date = time => new Date(time).toLocaleString();
    field('cache-info').onclick = () => run(async () => {
        const { meta, revision } = await store.info();
        expected = revision;
        field('dates').textContent = 'Created ' + date(meta.created) + '\nModified ' + date(meta.modified);
        for (const key of cacheFormat.fields) field('meta-' + key).value = meta[key];
        identity.querySelector('[role="alert"]').textContent = '';
        identity.showModal();
    });
    field('apply-info').onclick = () => run(async () => {
        const values = cacheFormat.fields.map(key => [key, field('meta-' + key).value.trim()]);
        await store.describe(Object.fromEntries(values), expected);
        await cacheHeader();
        identity.close();
    });
    field('close-info').onclick = () => identity.close();

    function describe({ meta, notes, maps }) {
        const total = maps.reduce((n, map) => n + map.pins.length, 0);
        return [meta.title || 'Untitled cache', meta.author, [meta.classification, meta.type].filter(Boolean).join(' · '),
            meta.origin, meta.description, meta.license, 'Modified ' + date(meta.modified),
            'Notes ' + notes.length + ' · Images ' + maps.length + ' · Pins ' + total].filter(Boolean).join('\n');
    }

    function requireSaved() {
        if (trail.some(frame => frame.dirty)) throw new Error('Use Back to finish earlier drafts before changing caches.');
        if (changed()) throw new Error('Save your draft in this browser before switching or exporting caches.');
    }

    function reset() {
        next = null;
        decision.value = '';
        feedback.textContent = '';
        if (link.hasAttribute('href')) {
            const url = link.href;
            link.removeAttribute('href');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        }
    }
    function open(title, summary, replacement) {
        field('cache-heading').textContent = title;
        field('summary').textContent = summary;
        field('replace-options').hidden = field('decision').hidden = !replacement;
        field('export-options').hidden = replacement;
        field('save-current').hidden = false;
        field('close-cache').textContent = replacement ? 'Cancel' : 'Close';
        dialog.showModal();
    }

    async function prepareDownload() {
        requireSaved();
        const current = await store.snapshot(expected);
        const bytes = cacheFormat.encode(current);
        const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
        link.download = 'Ember-Cache-' + stamp + 'Z.zip';
        link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
        field('export-summary').textContent = describe(current) + '\n' + Math.ceil(bytes.length / 1024) + ' KiB';
    }
    field('backup').onclick = () => run(async () => {
        reset();
        expected = (await store.info()).revision;
        await prepareDownload();
        open('Save Cache', '', false);
    });
    link.onclick = () => {
        feedback.textContent = 'Download requested. Check Files or Downloads for ' + link.download;
    };
    field('save-current').onclick = () => run(async () => {
        try {
            await prepareDownload();
            field('save-current').hidden = true;
            field('export-options').hidden = false;
            feedback.textContent = '';
        } catch (error) {
            dismiss();
            statusLine.textContent = error.message;
        }
    });

    async function preview(mode, file) {
        requireSaved();
        reset();
        const { meta, revision, recovery } = await store.info();
        expected = revision;
        let warning = '';
        if (file) {
            notebookBackup.checkSize(file.size);
            const bytes = new Uint8Array(await file.arrayBuffer());
            if (bytes[0] === 0x50) {
                next = cacheFormat.decode(bytes);
            } else {
                const old = await notebookBackup.decode(bytes);
                // Legacy exports had no cache identity or durable pin IDs.
                next = { meta: cacheFormat.blank(), notes: old.notes, maps: cacheFormat.identifyPins(old.maps) };
                warning = '\nOlder JSON backup. New cache and pin identities will be assigned.';
            }
        } else if (mode === 'Recover previous') {
            next = await store.previous();
        } else {
            next = { meta: cacheFormat.blank(), notes: [], maps: [] };
        }
        cacheFormat.validate(next);
        const missing = cacheFormat.missing(next);
        if (missing.length) warning += '\nMissing link targets: ' + missing.join(', ');
        for (const map of next.maps) await checkImage(map.image);
        field('switch-warning').textContent = 'Replaces “' + (meta.title || 'Untitled cache') +
            '”. Your current cache becomes the one local recovery copy.' +
            (recovery ? ' This replaces the previous recovery copy.' : '') + warning;
        open(mode, describe(next), true);
    }
    field('new-cache').onclick = () => run(() => preview('New Cache'));
    field('recover').onclick = () => run(() => preview('Recover previous'));
    field('restore').onclick = () => {
        if (changed()) {
            statusLine.textContent = 'Save your draft before loading a cache.';
            return;
        }
        field('backup-file').click();
    };
    field('backup-file').onchange = event => {
        const file = event.target.files[0];
        event.target.value = '';
        if (file) run(() => preview('Load Cache', file));
    };

    field('replace').onclick = () => run(async () => {
        requireSaved();
        if (!decision.value) throw new Error('Verify a separate copy or explicitly choose to continue without one.');
        await store.replace(next, expected);
        trail.length = 0;
        field('trail').hidden = true;
        document.querySelectorAll('.dialog-back').forEach(button => { button.hidden = true; });
        dismiss();
        selectedMap = null;
        scene.removeAttribute('src');
        field('markers').replaceChildren();
        field('maps').replaceChildren();
        show({ title: '', text: '' }, 'Cache changed.');
        await cacheHeader();
        const latest = await refresh();
        if (latest) show(await store.load(latest.id), 'Cache loaded.');
    });
    // The native close event is queued and can arrive after another preview opens.
    function dismiss() {
        reset();
        dialog.close();
    }
    field('close-cache').onclick = dismiss;
    dialog.oncancel = event => {
        event.preventDefault();
        if (!busy) dismiss();
    };
    identity.oncancel = event => { if (busy) event.preventDefault(); };
})();
