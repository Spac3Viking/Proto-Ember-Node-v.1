'use strict';

const cacheFormat = (() => {
    const zip = typeof module === 'undefined' ? cacheZip : require('./zip');
    const legacy = typeof module === 'undefined' ? notebookBackup : require('./backup');
    const encoder = new TextEncoder();
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    const fields = ['title', 'author', 'classification', 'type', 'origin', 'description', 'license'];
    const classifications = ['Real', 'Fictional', 'Instructional', 'Unknown'];
    const types = ['Field', 'Hearth', 'Training', 'Recovered', 'Saga', 'Seed', 'Expedition'];
    const coordinates = 'fraction from top left of displayed image, x right, y down';
    const uuid = value => typeof value === 'string' &&
        /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
    function blank(now = Date.now()) {
        return { id: crypto.randomUUID(), created: now, modified: now,
            ...Object.fromEntries(fields.map(key => [key, ''])) };
    }
    function check(value) {
        if (!value) throw new Error('Invalid cache contents or missing required file.');
    }
    function metadata(meta) {
        check(meta && uuid(meta.id) &&
            [meta.created, meta.modified].every(t => Number.isSafeInteger(t) && t >= 0 && t < 8640000000000000));
        const result = { id: meta.id, created: meta.created, modified: meta.modified };
        for (const key of fields) {
            check(typeof meta[key] === 'string' && meta[key].length <= 2000);
            result[key] = meta[key];
        }
        check((!meta.type || types.includes(meta.type)) &&
            (!meta.classification || classifications.includes(meta.classification)));
        return result;
    }
    function identifyPins(maps) {
        for (const map of maps) {
            for (const pin of map.pins) pin.id ??= crypto.randomUUID();
        }
        return maps;
    }
    function validate({ meta, notes, maps }) {
        metadata(meta);
        check(Array.isArray(notes) && Array.isArray(maps) && notes.length + maps.length * 2 <= 4094);
        if (notes.length || maps.length) legacy.validate(notes, maps);
        const seen = new Set();
        for (const map of maps) {
            const png = map.image.startsWith('data:image/png;base64,iVBORw0KGgo');
            check(png || map.image.startsWith('data:image/jpeg;base64,/9j/'));
            for (const pin of map.pins) {
                check(uuid(pin.id) && !seen.has(pin.id));
                seen.add(pin.id);
            }
        }
    }
    function encode({ notes, maps, meta }) {
        validate({ notes, maps, meta });
        const files = new Map();
        const text = (name, value) => files.set(name, encoder.encode(value));
        const json = (name, value) => text(name, JSON.stringify(value, null, 2));
        const manifest = { format: 'ember-node-cache', version: 1, meta: metadata(meta), notes: [], maps: [] };
        // Indent user-supplied material as Markdown code, including embedded newlines.
        const literal = value => '    ' + value.replace(/\r\n?|\n/g, '\n    ');
        const readme = ['# Ember Node cache', 'Extract the ZIP and open the links below. Notes are UTF-8 text. ' +
            'The image files are the saved Atlas copies. Keep the original ZIP to load in Ember Node.',
            ...fields.filter(k => meta[k]).map(k => '## ' + k[0].toUpperCase() + k.slice(1) + '\n\n' + literal(meta[k])),
            '## Inventory', 'Notes ' + notes.length + ' · Images ' + maps.length +
            ' · Pins ' + maps.reduce((n, m) => n + m.pins.length, 0),
            'Pin positions are percentages from the top left, measured right and down.'];
        for (const { id, title, updated, version, text: content } of notes) {
            const path = 'notes/' + id + '.md';
            text(path, content);
            manifest.notes.push({ id, title, updated, version, path });
            readme.push('[Note ' + id + '](' + path + ')\n\n' + literal(title));
        }
        for (const { id, title, credit, version, updated, image, pins } of maps) {
            const path = 'images/' + id + (image.startsWith('data:image/png') ? '.png' : '.jpg');
            const atlas = 'atlas/' + id + '.json';
            const binary = atob(image.slice(image.indexOf(',') + 1));
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            files.set(path, bytes);
            json(atlas, { coordinates, pins });
            manifest.maps.push({ id, title, credit, version, updated, path, atlas });
            readme.push('[Image ' + id + '](' + path + ') · [Pin data](' + atlas + ')\n\n' + literal(credit ? title + '\n' + credit : title));
            for (const p of pins) {
                const position = [p.x, p.y].map(n => (n * 100).toFixed(2) + '%').join(', ');
                readme.push(literal([p.name, p.category, position].filter(Boolean).join(' · ') + '\n' + p.text));
            }
        }
        json('cache.json', manifest);
        text('README.md', readme.join('\n\n'));
        return zip.pack(files);
    }
    function decode(bytes) {
        const files = zip.unpack(bytes);
        function take(path) {
            check(files.has(path));
            const data = files.get(path);
            files.delete(path);
            return data;
        }
        const json = name => JSON.parse(decoder.decode(take(name)));
        check(take('README.md').length);
        const manifest = json('cache.json');
        check(manifest?.format === 'ember-node-cache' && manifest.version === 1 &&
            Array.isArray(manifest.notes) && Array.isArray(manifest.maps) &&
            manifest.notes.length + 2 * manifest.maps.length === files.size);
        const meta = metadata(manifest.meta);
        const notes = manifest.notes.map(({ id, title, updated, version, path }) => {
            check(path === 'notes/' + id + '.md' && !/[\r\n]/.test(title));
            return { id, title, updated, version, text: decoder.decode(take(path)) };
        });
        const maps = manifest.maps.map(({ id, title, credit, version, updated, path, atlas }) => {
            const png = path === 'images/' + id + '.png';
            check((png || path === 'images/' + id + '.jpg') && atlas === 'atlas/' + id + '.json');
            const data = take(path);
            check(data.length <= 9 * 1024 * 1024);
            const info = json(atlas);
            check(info.coordinates === coordinates && Array.isArray(info.pins));
            const pins = info.pins.map(({ id, x, y, name, category, text }) => ({ id, x, y, name, category, text }));
            let image = png ? 'data:image/png;base64,' : 'data:image/jpeg;base64,';
            for (let i = 0; i < data.length; i += 24576) {
                image += btoa(String.fromCharCode(...data.subarray(i, i + 24576)));
            }
            return { id, title, credit, version, updated, image, pins };
        });
        const result = { notes, maps, meta };
        validate(result);
        return result;
    }
    return { encode, decode, fields, types, classifications, metadata, blank, identifyPins, validate };
})();
if (typeof module !== 'undefined') module.exports = cacheFormat;
