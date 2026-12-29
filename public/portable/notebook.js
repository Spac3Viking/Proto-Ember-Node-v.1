'use strict';

const field = id => document.getElementById(id);
const title = field('title');
const body = field('text');
const library = field('library');
const statusLine = field('status');
let store;
let active = { title: '', text: '' };
let busy = false;

function changed() {
    return title.value !== active.title || body.value !== active.text;
}

function canLeave() {
    return !changed() || window.confirm('Discard unsaved edits to this note?');
}

function show(note, message) {
    active = note;
    title.value = note.title;
    body.value = note.text;
    body.scrollTop = 0;
    library.value = note.id || '';
    statusLine.textContent = message;
}

async function refresh() {
    const entries = await store.list();
    library.replaceChildren(new Option('Saved notes (' + entries.length + ')', ''));
    for (const entry of entries) {
        library.add(new Option(entry.title + ' · #' + entry.id, entry.id));
    }
    library.value = active.id || '';
    return entries[0];
}

// Lock the editor across asynchronous reads so late results cannot replace new typing.
async function run(task) {
    if (busy) return;
    busy = true;
    title.readOnly = body.readOnly = true;
    const buttons = document.querySelectorAll('button, select');
    buttons.forEach(control => { control.disabled = true; });
    try {
        await task();
    } catch (error) {
        const target = document.querySelector('dialog[open] [role="alert"], dialog[open] [role="status"]') || statusLine;
        target.textContent = error.message || 'Could not complete that action.';
    } finally {
        busy = false;
        title.readOnly = body.readOnly = false;
        buttons.forEach(control => { control.disabled = false; });
        field('handoff').disabled = field('atlas-tab').disabled = field('save').disabled = library.disabled =
            field('backup').disabled = field('restore').disabled = !store;
    }
}

function edited() {
    statusLine.textContent = changed() ? 'Unsaved edits.' : (active.id ? 'Saved in this browser.' : 'New note.');
}
title.oninput = body.oninput = edited;
window.addEventListener('beforeunload', event => {
    if (changed()) {
        event.preventDefault();
        event.returnValue = true;
    }
});

field('new').onclick = () => {
    if (!canLeave()) return;
    show({ title: '', text: '' }, 'New note.');
    body.focus();
};

library.onchange = () => {
    const id = Number(library.value);
    library.value = active.id || '';
    if (!id || !canLeave()) return;
    run(async () => {
        const note = await store.load(id);
        if (!note) throw new Error('That note is no longer available.');
        show(note, 'Opened from this browser.');
    });
};

field('save').onclick = () => run(async () => {
    const note = await store.save({ ...active, title: title.value, text: body.value });
    show(note, 'Saved in this browser.');
    await refresh();
});

field('open').onclick = () => field('file').click();
field('file').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    run(async () => {
        if (file.size > notebookCore.maxBytes) throw new Error('Choose a file up to 2 MiB.');
        const note = notebookCore.openText(file.name, await file.arrayBuffer());
        if (!canLeave()) return;
        show({ title: '', text: '' }, 'Opened a copy. Save to keep it in this browser.');
        title.value = note.title;
        body.value = note.text;
    });
};

field('download').onclick = () => {
    const link = document.createElement('a');
    link.download = notebookCore.filenameFor(title.value);
    link.href = URL.createObjectURL(new Blob([body.value], { type: 'text/markdown;charset=utf-8' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    statusLine.textContent = 'Download requested. Check your downloads.' + (changed() ? ' Browser edits still unsaved.' : '');
};

const backupDialog = field('backup-dialog');
const downloadBackup = field('save-backup');
function totals(notes, maps) {
    const count = (n, label) => n + ' ' + label + (n === 1 ? '' : 's');
    return count(notes.length, 'note') + ' · ' + count(maps.length, 'image') + ' · ' +
        count(maps.reduce((sum, map) => sum + map.pins.length, 0), 'pin');
}
field('backup').onclick = () => run(async () => {
    if (changed()) throw new Error('Save your edits in this browser before backing up.');
    const { notes, maps } = await store.snapshot();
    const bytes = await notebookBackup.encode(notes, maps);
    const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
    downloadBackup.download = 'Ember-Node-' + stamp + 'Z.json';
    downloadBackup.href = URL.createObjectURL(new Blob([bytes], { type: 'application/json' }));
    field('summary').textContent = totals(notes, maps) +
        ' · ' + Math.ceil(bytes.length / 1024) + ' KiB';
    backupDialog.showModal();
});
field('close-backup').onclick = () => backupDialog.close();
downloadBackup.onclick = () => {
    statusLine.textContent = 'Backup requested. Check your downloads for ' + downloadBackup.download;
    backupDialog.close();
};
backupDialog.onclose = () => {
    const url = downloadBackup.href;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
};

field('restore').onclick = () => {
    if (changed()) {
        statusLine.textContent = 'Save your edits in this browser before restoring.';
        return;
    }
    field('backup-file').click();
};
field('backup-file').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || changed()) return;
    run(async () => {
        notebookBackup.checkSize(file.size);
        const data = await notebookBackup.decode(await file.arrayBuffer());
        const date = new Date(data.created).toLocaleString();
        for (const map of data.maps) await checkImage(map.image);
        if (!window.confirm('Restore backup from ' + date + '?\n' + totals(data.notes, data.maps) +
            '\nExisting records will stay. Matching records will be skipped.')) return;
        const count = await store.restore(data);
        const latest = await refresh();
        if (!field('atlas').hidden) await openAtlas();
        const message = 'Notes added: ' + count.notes + ' · Images added: ' + count.maps +
            ' · Already present: ' + (data.notes.length + data.maps.length - count.notes - count.maps);
        if (!active.id && latest) show(await store.load(latest.id), message);
        else statusLine.textContent = message;
    });
};

run(async () => {
    try {
        store = await openNotebook();
        const latest = await refresh();
        if (latest) show(await store.load(latest.id), 'Opened from this browser.');
        else statusLine.textContent = 'New note. Save when ready.';
    } catch {
        store = null;
        statusLine.textContent = 'Browser storage unavailable. Use Download to keep your work.';
    }
});
