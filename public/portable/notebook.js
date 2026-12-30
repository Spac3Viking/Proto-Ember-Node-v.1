'use strict';

const field = id => document.getElementById(id);
const title = field('title');
const body = field('text');
const library = field('library');
const statusLine = field('status');
let store;
let active = { title: '', text: '' };
let noteLinks = [];
const trail = [];
let busy = false;

async function cacheHeader() {
    const { meta, recovery } = await store.info();
    field('cache-name').textContent = meta.title || 'Untitled cache';
    field('recover').hidden = !recovery;
}

field('about').onclick = () => field('intro').showModal();
field('close-intro').onclick = () => field('intro').close();
field('intro').onclose = () => field('about').focus({ preventScroll: true });

function changed() {
    return title.value !== active.title || body.value !== active.text ||
        JSON.stringify(noteLinks) !== JSON.stringify(active.links || []);
}

function canLeave() {
    return !changed() || window.confirm('Discard unsaved edits to this note?');
}

function show(note, message) {
    active = note;
    noteLinks = [...(note.links || [])];
    field('attach').textContent = noteLinks.length ? 'Links (' + noteLinks.length + ')' : 'Attach';
    field('download').textContent = /\.txt$/i.test(note.source) ? 'Download .txt' : 'Download .md';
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
            field('attach').disabled = field('new-cache').disabled = field('cache-info').disabled = field('recover').disabled =
            field('backup').disabled = field('restore').disabled = !store;
    }
}

function edited() {
    statusLine.textContent = changed() ? 'Unsaved edits.' : (active.id ? 'Saved in this browser.' : 'New note.');
}
title.oninput = body.oninput = edited;
window.addEventListener('beforeunload', event => {
    if (changed() || trail.some(frame => frame.dirty)) {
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
    const note = await store.save({ ...active, links: noteLinks, title: title.value, text: body.value });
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
    if (/\.txt$/i.test(active.source)) link.download = link.download.slice(0, -3) + '.txt';
    link.href = URL.createObjectURL(new Blob([body.value], { type: 'text/markdown;charset=utf-8' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    statusLine.textContent = 'Download requested. Check your downloads.' + (changed() ? ' Browser edits still unsaved.' : '');
};

run(async () => {
    try {
        store = await openNotebook();
        await cacheHeader();
        const latest = await refresh();
        if (latest) show(await store.load(latest.id), 'Opened from this browser.');
        else statusLine.textContent = 'New note. Save when ready.';
    } catch {
        store = null;
        statusLine.textContent = 'Browser storage unavailable. Use Download to keep your work.';
    }
});
