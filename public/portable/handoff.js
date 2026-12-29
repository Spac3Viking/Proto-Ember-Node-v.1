'use strict';

// Keep the exchange in memory only. Nothing is sent or persisted when it opens.
(() => {
    const dialog = field('exchange');
    const message = field('exchange-status');
    const question = field('question');
    const preview = field('package-text');
    const reply = field('reply');
    const replyTitle = field('reply-title');
    const notes = field('pick-note');
    const maps = field('pick-map');
    const pins = field('pick-pin');
    const selected = new Map();
    let pinChoices = [];
    let generated = '';

    function panel(name) {
        for (const id of ['prepare', 'review-panel', 'receive']) field(id).hidden = id !== name;
        field('outgoing').setAttribute('aria-pressed', String(name !== 'receive'));
        field('incoming').setAttribute('aria-pressed', String(name === 'receive'));
        message.textContent = '';
        dialog.scrollTop = 0;
    }

    function choices(control, entries, prompt) {
        control.replaceChildren(new Option(prompt, ''));
        for (const entry of entries) control.add(new Option(entry.title + ' · #' + entry.id, entry.id));
    }

    field('handoff').onclick = () => run(async () => {
        const entries = await store.list();
        const images = await store.list('maps');
        choices(notes, entries, entries.length ? 'Choose a note…' : 'No saved notes');
        choices(maps, images, 'Choose an image…');
        field('pick-atlas').hidden = !images.length;
        field('pick-atlas').open = false;
        pins.replaceChildren(new Option('Choose an image first', ''));
        field('share-package').hidden = typeof navigator.share !== 'function';
        panel('prepare');
        dialog.showModal();
        if (changed()) message.textContent = 'Your open draft stays in the notebook. Only saved versions are listed.';
    });

    function add(key, source) {
        if (selected.has(key)) {
            message.textContent = 'Already selected.';
            return;
        }
        selected.set(key, source);
        const item = document.createElement('li');
        const remove = document.createElement('button');
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', 'Remove ' + source.label);
        remove.onclick = () => {
            selected.delete(key);
            item.remove();
            message.textContent = '';
        };
        item.append(source.label, remove);
        field('sources').append(item);
        message.textContent = '';
    }

    notes.onchange = () => run(async () => {
        const id = Number(notes.value);
        notes.value = '';
        if (!id) return;
        const note = await store.load(id);
        if (!note) throw new Error('Reopen the handoff to refresh the list.');
        add('note-' + id, notebookCore.handoffSource(note));
    });
    maps.onchange = () => run(async () => {
        pinChoices = [];
        pins.replaceChildren(new Option('Choose an image first', ''));
        if (!maps.value) return;
        const map = await store.load(Number(maps.value), 'maps');
        if (!map) throw new Error('Reopen the handoff to refresh the list.');
        pinChoices = map.pins.map(pin => notebookCore.handoffSource(pin, true));
        pins.replaceChildren(new Option(pinChoices.length ? 'Choose a pin…' : 'No pins on this image', ''));
        pinChoices.forEach((source, i) => pins.add(new Option((i + 1) + '. ' + source.label, i)));
    });
    pins.onchange = () => {
        if (pins.value === '') return;
        add('pin-' + maps.value + '-' + pins.value, pinChoices[Number(pins.value)]);
        pins.value = '';
        field('pick-atlas').open = false;
    };
    field('review').onclick = () => {
        try {
            generated = notebookCore.handoffText(question.value, [...selected.values()]);
            preview.value = generated;
            panel('review-panel');
            preview.scrollTop = 0;
        } catch (error) {
            message.textContent = error.message;
        }
    };
    field('revise').onclick = () => {
        if (preview.value !== generated && !window.confirm('Discard your preview edits and change the selection?')) return;
        generated = preview.value = '';
        panel('prepare');
    };
    field('outgoing').onclick = () => panel(generated ? 'review-panel' : 'prepare');
    field('incoming').onclick = () => panel('receive');

    // Call native APIs directly in the tap handler to retain mobile user activation.
    function outgoingText() {
        if (preview.value.trim()) return preview.value;
        message.textContent = 'The preview is empty.';
        return '';
    }
    field('copy-package').onclick = async () => {
        const text = outgoingText();
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            message.textContent = 'Copied. Paste into ChatGPT, then use Bring back for the reply.';
        } catch {
            preview.focus();
            preview.select();
            message.textContent = 'Use Copy on the selected text or save the Markdown file.';
        }
    };
    field('share-package').onclick = async () => {
        const text = outgoingText();
        if (!text) return;
        try {
            await navigator.share({ text });
            message.textContent = 'Use Bring back to review a reply.';
        } catch (error) {
            message.textContent = error.name === 'AbortError' ? 'Share cancelled.' : 'Try Copy or Save .md instead.';
        }
    };
    field('download-package').onclick = () => {
        const text = outgoingText();
        if (!text) return;
        const link = document.createElement('a');
        link.download = 'Ember-Handoff-' + new Date().toISOString().slice(0, 10) + '.md';
        link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        message.textContent = 'Check your downloads. The file contains unencrypted text.';
    };

    field('open-reply').onclick = () => field('reply-file').click();
    field('reply-file').onchange = event => {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        run(async () => {
            if (file.size > notebookCore.maxBytes) throw new Error('Choose a reply up to 2 MiB.');
            const note = notebookCore.openText(file.name, await file.arrayBuffer());
            if ((reply.value || replyTitle.value) && !window.confirm('Replace the reply draft with this file?')) return;
            reply.value = note.text;
            replyTitle.value = note.title;
            message.textContent = 'Review the text before saving.';
        });
    };
    field('save-reply').onclick = () => run(async () => {
        reply.readOnly = replyTitle.readOnly = true;
        try {
            const saved = await store.save({ title: replyTitle.value.trim() || 'AI return', text: reply.value });
            reply.value = replyTitle.value = '';
            message.textContent = 'Saved as a new note. Your original notes are unchanged.';
            if (!changed() && !field('notebook').hidden) show(saved, 'Saved AI return as a new note.');
            await refresh();
        } finally {
            reply.readOnly = replyTitle.readOnly = false;
        }
    });
    function close() {
        if (busy) return;
        if ((reply.value || replyTitle.value) && !window.confirm('Discard the unsaved reply?')) return;
        if (!generated && question.value.trim() && !window.confirm('Discard the handoff question and selection?')) return;
        dialog.close();
        selected.clear();
        pinChoices = [];
        question.value = generated = preview.value = reply.value = replyTitle.value = '';
        field('sources').replaceChildren();
    }
    field('close-exchange').onclick = close;
    dialog.oncancel = event => { event.preventDefault(); close(); };
    window.addEventListener('beforeunload', event => {
        if (dialog.open && (reply.value || replyTitle.value)) {
            event.preventDefault();
            event.returnValue = true;
        }
    });
})();
