'use strict';

const attachments = field('attachments');
const back = field('trail');
const picker = field('mark-picker');
const supported = new Map();

// Keep a visible dot and the accessible name even when a device lacks the font.
function glyph(char) {
    if (!supported.has(char)) {
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = '24px "Segoe UI Historic", "Segoe UI Symbol", sans-serif';
        const pixels = value => {
            ctx.clearRect(0, 0, 40, 40);
            ctx.fillText(value, 2, 30);
            return ctx.getImageData(0, 0, 40, 40).data;
        };
        const sample = pixels(char);
        const missing = pixels('\u{10ffff}');
        supported.set(char, sample.some((byte, i) => byte !== missing[i]) && sample.some(Boolean));
    }
    return supported.get(char) ? char : '●';
}

function drawMark(element, mark) {
    element.style.setProperty('--swatch', vocabulary.colors[mark.color]);
    element.textContent = glyph(mark.char);
}

function updateMark() {
    const mark = editingPin.mark;
    drawMark(field('mark-sample'), mark);
    field('mark-label').textContent = mark.name + ' · ' + mark.color;
    for (const button of picker.querySelectorAll('button')) {
        const selected = button.dataset.color ? button.dataset.color === mark.color :
            button.dataset.group === mark.group && button.value === mark.char;
        button.setAttribute('aria-pressed', String(selected));
    }
}

for (const [key, color] of Object.entries(vocabulary.colors)) {
    const button = document.createElement('button');
    button.textContent = key;
    button.dataset.color = key;
    button.style.setProperty('--swatch', color);
    button.onclick = () => {
        editingPin.mark = { ...editingPin.mark, color: key };
        updateMark();
    };
    field('colors').append(button);
}
for (const [group, symbols] of Object.entries(vocabulary.groups)) {
    const details = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = ({ markers: 'Markers', elemental: 'Spiral', futhark: 'Elder Futhark' })[group] + ' · ' + symbols.length;
    const buttons = document.createElement('div');
    for (const symbol of symbols) {
        const button = document.createElement('button');
        button.value = symbol.char;
        button.dataset.group = group;
        button.title = symbol.name;
        button.setAttribute('aria-label', symbol.name);
        button.textContent = glyph(symbol.char);
        if (button.textContent !== symbol.char) {
            button.className = 'fallback';
            button.textContent = symbol.name.split(' ')[0];
        }
        button.onclick = () => {
            editingPin.mark = { ...symbol, group, color: editingPin.mark.color };
            updateMark();
        };
        buttons.append(button);
    }
    details.append(heading, buttons);
    field('symbols').append(details);
}

const templates = field('templates-dialog');
field('templates').onclick = () => templates.showModal();
field('close-templates').onclick = () => templates.close();
for (const text of vocabulary.templates) {
    const button = document.createElement('button');
    button.textContent = text.split('\n')[0].replace(/^# /, '');
    button.onclick = () => {
        if (!canLeave()) return;
        templates.close();
        show({ title: '', text: '' }, 'Editable template. Save when ready.');
        title.value = button.textContent;
        body.value = text;
        body.focus();
    };
    field('template-list').append(button);
}

function target(ref) {
    const [kind, key] = ref.split(':');
    return { storeName: kind === 'note' ? 'notes' : 'maps', id: Number(key) };
}

async function linkEditor(owner, links) {
    const host = field(owner + '-links');
    const options = new Map();
    for (const [kind, table] of [['note', 'notes'], ['image', 'maps']]) {
        for (const item of await store.list(table)) {
            options.set(kind + ':' + item.id, (kind === 'note' ? 'Note' : 'Image') + ' · ' + item.title + ' #' + item.id);
        }
    }
    function render() {
        host.replaceChildren();
        if (owner === 'note') field('attach').textContent = links.length ? 'Links (' + links.length + ')' : 'Attach';
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Link a saved note or image');
        select.add(new Option('Link a saved note or image…', ''));
        for (const [ref, label] of options) {
            if (!links.includes(ref)) select.add(new Option(label, ref));
        }
        select.onchange = () => {
            if (!select.value) return;
            links.push(select.value);
            render();
        };
        host.append(select);
        links.forEach((ref, index) => {
            const row = document.createElement('div');
            row.className = 'link-row';
            const label = options.get(ref);
            const open = document.createElement(label ? 'button' : 'span');
            open.textContent = label ? '↗ ' + label : 'Missing ' + ref;
            if (label) open.onclick = () => run(() => follow(owner, ref));
            const remove = document.createElement('button');
            remove.textContent = 'Unlink';
            remove.setAttribute('aria-label', 'Remove link to ' + (label || ref));
            remove.onclick = () => { links.splice(index, 1); render(); };
            row.append(open, remove);
            host.append(row);
        });
    }
    render();
}

async function showLinks() {
    await linkEditor('note', noteLinks);
    field('source-name').textContent = active.source ? 'Imported from ' + active.source : '';
    field('delete-note').hidden = !active.id;
    attachments.querySelector('[role="alert"]').textContent = '';
    attachments.showModal();
}
field('attach').onclick = () => run(showLinks);
field('done-links').onclick = () => attachments.close();
attachments.onclose = () => { if (!field('notebook').hidden) edited(); };
field('import-text').onclick = () => field('attachment-file').click();
field('attachment-file').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    run(async () => {
        if (file.size > notebookCore.maxBytes) throw new Error('Choose a file up to 2 MiB.');
        const draft = notebookCore.openText(file.name, await file.arrayBuffer());
        const saved = await store.save({ ...draft, source: file.name });
        noteLinks.push('note:' + saved.id);
        await refresh();
        await linkEditor('note', noteLinks);
        attachments.querySelector('[role="alert"]').textContent = 'Imported. Save the parent note to keep the link.';
    });
};

async function deleteRecord(name, record) {
    const { revision } = await store.info();
    const snapshot = await store.snapshot(revision);
    const ref = (name === 'notes' ? 'note:' : 'image:') + record.id;
    const inbound = cacheFormat.references(snapshot).get(ref) || [];
    const warning = inbound.length ? '\nThese links will be marked missing:\n' + inbound.join('\n') : '';
    const action = name === 'notes' ? 'Delete this note and discard its edits?' : 'Remove this image and all its pins and field notes?';
    if (!window.confirm(action + '\n' + record.title + warning)) return false;
    await store.remove(name, record, revision);
    return true;
}
field('delete-note').onclick = () => run(async () => {
    if (!await deleteRecord('notes', active)) return;
    attachments.close();
    show({ title: '', text: '' }, 'Note deleted.');
    await refresh();
});

// Carry only the path the reader chose. Never recursively expand linked records.
function updateTrail() {
    back.hidden = !trail.length;
    if (trail.length) back.textContent = '← Back · ' + trail.at(-1).label;
    for (const button of document.querySelectorAll('.dialog-back')) button.hidden = back.hidden;
}

function pinDraft() {
    return { ...editingPin, name: field('pin-name').value, category: field('category').value,
        text: field('field-note').value, scroll: pinDialog.scrollTop, textScroll: field('field-note').scrollTop };
}

function pinEdited(pin, original) {
    return !original || pin.name !== original.name || pin.text !== original.text ||
        pin.category !== original.category || JSON.stringify(pin.mark) !== JSON.stringify(original.mark || vocabulary.initial) ||
        JSON.stringify(pin.links) !== JSON.stringify(original.links || []);
}

async function follow(owner, ref) {
    const { storeName, id } = target(ref);
    const record = await store.load(id, storeName);
    if (!record) throw new Error('Missing target. You can remove this link.');
    const frame = {
        active, title: title.value, text: body.value, links: [...noteLinks], scroll: body.scrollTop,
        dirty: changed(), noteDirty: changed(), label: title.value || 'Untitled', dialogScroll: attachments.scrollTop,
    };
    if (owner === 'pin') {
        const pin = pinDraft();
        const original = selectedMap.pins[pin.index];
        frame.pin = pin;
        frame.map = selectedMap.id;
        frame.pinId = original?.id;
        frame.label = selectedMap.title + ' · ' + (pin.name || 'New pin');
        frame.zoom = zoom;
        frame.left = view.scrollLeft;
        frame.top = view.scrollTop;
        frame.pinDirty = pinEdited(pin, original);
        frame.original = original;
        frame.dirty ||= frame.pinDirty;
        pinDialog.close();
    } else attachments.close();
    trail.push(frame);
    updateTrail();
    if (storeName === 'notes') {
        switchWorkspace(false);
        await refresh();
        show(record, 'Opened linked note.');
    } else {
        switchWorkspace(true);
        await openAtlas(id);
    }
}

back.onclick = () => run(async () => {
    const frame = trail.at(-1);
    if (!frame) return;
    const sameDraft = active === frame.active && title.value === frame.title && body.value === frame.text &&
        JSON.stringify(noteLinks) === JSON.stringify(frame.links);
    if (!sameDraft && changed() && !canLeave()) return;
    if (pinDialog.open && pinEdited(pinDraft(), selectedMap.pins[editingPin.index]) &&
        !window.confirm('Discard the edits to this pin and go back?')) return;
    if (pinDialog.open) pinDialog.close();
    if (attachments.open) attachments.close();
    const latest = frame.active.id ? await store.load(frame.active.id) : null;
    await refresh();
    if (frame.noteDirty || !frame.active.id) {
        show(frame.active, 'Returned to draft.');
        title.value = frame.title;
        body.value = frame.text;
        noteLinks = frame.links;
        field('attach').textContent = noteLinks.length ? 'Links (' + noteLinks.length + ')' : 'Attach';
    } else if (latest) show(latest, 'Returned to note.');
    else show({ title: '', text: '' }, 'The original note was removed.');
    trail.pop();
    updateTrail();
    switchWorkspace(!!frame.pin);
    if (!frame.pin) {
        body.scrollTop = frame.scroll;
        if (frame.active.id && !latest && !frame.dirty) return;
        await showLinks();
        attachments.scrollTop = frame.dialogScroll;
        return;
    }
    await openAtlas(frame.map);
    if (!selectedMap) {
        statusLine.textContent = 'The original image was removed.';
        return;
    }
    resizeSheet(frame.zoom);
    view.scrollLeft = frame.left;
    view.scrollTop = frame.top;
    const pin = frame.pin;
    const index = selectedMap.pins.findIndex(item => item.id === frame.pinId);
    const current = selectedMap.pins[index];
    if (!current && !frame.pinDirty) {
        statusLine.textContent = 'The original pin was removed.';
        return;
    }
    const conflict = frame.pinDirty && JSON.stringify(current) !== JSON.stringify(frame.original);
    await presentPin(conflict ? -1 : index, frame.pinDirty ? pin : current);
    if (conflict) field('pin-error').textContent = 'The original pin changed. Save this draft as a new pin.';
    pinDialog.scrollTop = pin.scroll;
    field('field-note').scrollTop = pin.textScroll;
});

for (const panel of [pinDialog, attachments]) {
    const button = document.createElement('button');
    button.className = 'dialog-back';
    button.textContent = '← Back';
    button.hidden = true;
    button.onclick = () => back.onclick();
    panel.prepend(button);
}
