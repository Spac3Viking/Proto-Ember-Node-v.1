'use strict';

const view = field('viewport');
const sheet = field('sheet');
const scene = field('scene');
const pinDialog = field('pin-dialog');
let selectedMap, editingPin, zoom = 1;

async function checkImage(src) {
    const image = new Image();
    image.src = src;
    try {
        await image.decode();
    } catch {
        throw new Error('Unable to read image. Check the file and try again.');
    }
    if (image.naturalWidth > 4096 || image.naturalHeight > 4096) {
        throw new Error('Invalid Atlas image dimensions.');
    }
}

// Keep a static, orientation-correct copy without camera metadata.
async function prepareImage(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 16 * 1024 * 1024) {
        throw new Error('Choose a JPEG, PNG or WebP up to 16 MiB.');
    }
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    try {
        const scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally {
        bitmap.close();
    }
    let image = file.type === 'image/png' ? canvas.toDataURL() : canvas.toDataURL('image/jpeg', .92);
    if (image.length > 12 * 1024 * 1024) image = canvas.toDataURL('image/jpeg', .84);
    if (image.length > 12 * 1024 * 1024) throw new Error('Choose a smaller image.');
    await checkImage(image);
    return image;
}

function resizeSheet(factor = zoom) {
    if (sheet.hidden || !view.clientWidth || !scene.naturalWidth) return;
    const w = view.clientWidth, h = view.clientHeight;
    const x = sheet.offsetWidth > w ? (view.scrollLeft + w / 2) / sheet.offsetWidth : .5;
    const y = sheet.offsetHeight > h ? (view.scrollTop + h / 2) / sheet.offsetHeight : .5;
    zoom = Math.max(1, Math.min(factor, 16));
    const scale = zoom * Math.min(w / scene.naturalWidth, h / scene.naturalHeight);
    sheet.style.width = scene.naturalWidth * scale + 'px';
    sheet.style.height = scene.naturalHeight * scale + 'px';
    view.scrollLeft = x * sheet.offsetWidth - w / 2;
    view.scrollTop = y * sheet.offsetHeight - h / 2;
}
new ResizeObserver(() => resizeSheet()).observe(view);
field('fit').onclick = () => resizeSheet(1);
field('plus').onclick = () => resizeSheet(zoom * 2);
field('minus').onclick = () => resizeSheet(zoom / 2);

// Native scrolling handles touch. Suppress the click that follows mouse panning.
let drag;
scene.onpointerdown = event => {
    drag = null;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    scene.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop };
};
scene.onpointermove = event => {
    if (!drag || !scene.hasPointerCapture(event.pointerId)) return;
    const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved) {
        view.scrollLeft = drag.left + dx;
        view.scrollTop = drag.top + dy;
    }
};
scene.onclick = event => {
    if (drag?.moved || busy) return;
    const rect = scene.getBoundingClientRect();
    const fraction = n => Math.min(1, Math.max(0, n));
    editPin(-1, { x: fraction((event.clientX - rect.left) / rect.width),
        y: fraction((event.clientY - rect.top) / rect.height) });
};

function paintPins() {
    const pins = selectedMap.pins;
    const list = field('pin-list');
    list.replaceChildren(new Option('Pins (' + pins.length + ')', ''));
    field('markers').replaceChildren();
    pins.forEach((pin, i) => {
        const mark = pin.mark || vocabulary.initial;
        const label = (i + 1) + '. ' + pin.name + (pin.category ? ' · ' + pin.category : '') +
            ' · ' + mark.name + ' · ' + mark.color;
        list.add(new Option(label, i));
        const marker = document.createElement('button');
        drawMark(marker, mark);
        marker.title = label;
        marker.setAttribute('aria-label', label);
        marker.style.left = pin.x * 100 + '%';
        marker.style.top = pin.y * 100 + '%';
        marker.onclick = () => editPin(i, pin);
        field('markers').append(marker);
    });
}

async function openAtlas(id) {
    const maps = await store.list('maps');
    const picker = field('maps');
    picker.replaceChildren(...maps.map(m => new Option(m.title + ' · #' + m.id, m.id)));
    const key = id || maps[0]?.id;
    selectedMap = key ? await store.load(key, 'maps') : null;
    sheet.hidden = field('atlas-tools').hidden = field('map-details').hidden = !selectedMap;
    field('atlas-credit').textContent = selectedMap?.credit || '';
    field('atlas-credit').hidden = !selectedMap?.credit;
    field('atlas-empty').hidden = !!selectedMap;
    picker.hidden = !selectedMap;
    if (!selectedMap) {
        scene.removeAttribute('src');
        statusLine.textContent = 'Images stay in this browser.';
        return;
    }
    picker.value = selectedMap.id;
    scene.alt = selectedMap.title;
    scene.src = selectedMap.image;
    await scene.decode();
    paintPins();
    resizeSheet(1);
    statusLine.textContent = 'Tap the image to add a pin. Zoom and drag to explore.';
}

function switchWorkspace(atlas) {
    field('cache-controls').hidden = atlas;
    field('notebook').hidden = atlas;
    field('atlas').hidden = !atlas;
    field('notes-tab').setAttribute('aria-pressed', String(!atlas));
    field('atlas-tab').setAttribute('aria-pressed', String(atlas));
}
field('atlas-tab').onclick = () => run(async () => {
    switchWorkspace(true);
    await openAtlas(selectedMap?.id);
});
field('notes-tab').onclick = () => { switchWorkspace(false); edited(); };
field('maps').onchange = event => run(() => openAtlas(Number(event.target.value)));
field('import-map').onclick = () => field('image-file').click();
field('image-file').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    run(async () => {
        statusLine.textContent = 'Preparing image…';
        const image = await prepareImage(file);
        const title = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 160) || 'Untitled';
        const saved = await store.saveMap({ title, image, credit: '', pins: [] });
        await openAtlas(saved.id);
    });
};
const mapDialog = field('map-dialog');
field('map-details').onclick = () => {
    field('map-name').value = selectedMap.title;
    field('map-credit').value = selectedMap.credit;
    field('map-error').textContent = '';
    mapDialog.showModal();
};
field('cancel-map').onclick = () => mapDialog.close();
field('delete-map').onclick = () => run(async () => {
    if (!await deleteRecord('maps', selectedMap)) return;
    mapDialog.close();
    await openAtlas();
});
field('save-map').onclick = () => run(async () => {
    const title = field('map-name').value.trim();
    if (!title) throw new Error('Name this image.');
    const saved = await store.saveMap({ ...selectedMap, title, credit: field('map-credit').value.trim() });
    mapDialog.close();
    await openAtlas(saved.id);
});

field('pin-list').onchange = event => {
    if (event.target.value === '') return;
    const index = Number(event.target.value);
    event.target.value = '';
    editPin(index, selectedMap.pins[index]);
};
function editPin(index, pin) {
    return run(() => presentPin(index, pin));
}
async function presentPin(index, pin) {
    editingPin = { index, x: pin.x, y: pin.y, links: [...(pin.links || [])], mark: pin.mark || vocabulary.initial };
    field('mark-picker').open = false;
    updateMark();
    await linkEditor('pin', editingPin.links);
    field('pin-heading').textContent = index < 0 ? 'New field pin' : 'Field pin ' + (index + 1);
    field('pin-error').textContent = '';
    field('pin-name').value = pin.name || '';
    field('category').value = pin.category || '';
    field('field-note').value = pin.text || '';
    field('delete-pin').hidden = index < 0;
    await refresh();
    const copy = field('copy-note');
    copy.replaceChildren(new Option('Append an independent copy…', ''));
    for (const option of library.options) {
        if (option.value) copy.add(new Option(option.text, option.value));
    }
    copy.hidden = copy.length < 2;
    pinDialog.showModal();
}
field('copy-note').onchange = event => run(async () => {
    const id = Number(event.target.value);
    event.target.value = '';
    if (!id) return;
    const note = await store.load(id);
    if (!field('pin-name').value) field('pin-name').value = note.title.slice(0, 100);
    const text = field('field-note');
    text.value += (text.value ? '\n\n' : '') + note.text;
});
field('cancel-pin').onclick = () => pinDialog.close();
field('save-pin').onclick = () => savePin(false);
field('delete-pin').onclick = () => {
    if (window.confirm('Remove this pin and its field note?')) savePin(true);
};
function savePin(remove) {
    run(async () => {
        const { index, x, y } = editingPin;
        const pins = selectedMap.pins.slice();
        if (remove) pins.splice(index, 1);
        else {
            const name = field('pin-name').value.trim();
            if (!name) throw new Error('Name this point of interest.');
            const text = field('field-note').value;
            if (new TextEncoder().encode(text).length > notebookCore.maxBytes) throw new Error('Field note exceeds 2 MiB.');
            const id = index < 0 ? crypto.randomUUID() : pins[index].id;
            pins[index < 0 ? pins.length : index] = { id, x, y, name, category: field('category').value.trim(), text,
                mark: editingPin.mark, links: editingPin.links };
        }
        selectedMap = await store.saveMap({ ...selectedMap, pins });
        paintPins();
        pinDialog.close();
        statusLine.textContent = remove ? 'Pin removed.' : 'Pin saved in this browser.';
    });
}
