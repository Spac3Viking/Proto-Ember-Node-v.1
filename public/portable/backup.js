'use strict';

const notebookBackup = (() => {
    const format = 'ember-node-notebook';
    const maxBytes = 64 * 1024 * 1024;
    const encoder = new TextEncoder();

    function checkSize(bytes) {
        if (bytes > maxBytes) throw new Error('Backup exceeds the 64 MiB limit. No notes changed.');
    }

    // A checksum detects accidental changes. It does not authenticate the author.
    async function digest(data) {
        const hash = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(data)));
        return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
    }

    function validate(notes, maps) {
        if (!Array.isArray(notes) || !Array.isArray(maps) || !(notes.length || maps.length)) {
            throw new Error('No saved notebook or Atlas data.');
        }
        const ids = new Set();
        for (const note of notes) {
            if (!note || !Number.isSafeInteger(note.id) || note.id <= 0 || ids.has(note.id) ||
                !Number.isSafeInteger(note.version) || note.version <= 0 ||
                !Number.isSafeInteger(note.updated) || note.updated < 0 ||
                typeof note.title !== 'string' || !note.title.trim() || /[\r\n]/.test(note.title) ||
                typeof note.text !== 'string' || !note.text.trim() ||
                encoder.encode(note.text).length > 2 * 1024 * 1024) {
                throw new Error('Invalid or duplicate note in backup. No notes changed.');
            }
            ids.add(note.id);
        }
        ids.clear();
        for (const map of maps) {
            if (!map || !Number.isSafeInteger(map.id) || map.id < 1 || ids.has(map.id) ||
                !Number.isSafeInteger(map.version) || map.version < 1 ||
                !Number.isSafeInteger(map.updated) || map.updated < 0 ||
                typeof map.title !== 'string' || !map.title.trim() || map.title.length > 160 ||
                typeof map.credit !== 'string' || map.credit.length > 300 ||
                typeof map.image !== 'string' || map.image.length > 12 * 1024 * 1024 ||
                !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(map.image) ||
                !Array.isArray(map.pins)) throw new Error('Invalid Atlas image record.');
            ids.add(map.id);
            for (const pin of map.pins) {
                if (!pin || ![pin.x, pin.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) ||
                    typeof pin.name !== 'string' || !pin.name.trim() || pin.name.length > 100 ||
                    typeof pin.category !== 'string' || pin.category.length > 60 ||
                    typeof pin.text !== 'string' || encoder.encode(pin.text).length > 2 * 1024 * 1024) {
                    throw new Error('Invalid Atlas pin or field note.');
                }
            }
        }
    }

    async function encode(notes, maps = []) {
        validate(notes, maps);
        const data = { format, version: 2, created: new Date().toISOString(), notes, maps };
        const bytes = encoder.encode(JSON.stringify({ data, sha256: await digest(data) }));
        checkSize(bytes.length);
        return bytes;
    }

    async function decode(bytes) {
        checkSize(bytes.byteLength);
        let file;
        try {
            file = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
        } catch {
            throw new Error('Cannot read this file. Choose an Ember Node JSON backup.');
        }
        const data = file?.data;
        if (data?.format !== format || ![1, 2].includes(data.version) || !Number.isFinite(Date.parse(data.created))) {
            throw new Error('Unrecognized backup format or version.');
        }
        const maps = data.version === 1 ? [] : data.maps;
        validate(data.notes, maps);
        if (file.sha256 !== await digest(data)) throw new Error('Backup checksum mismatch. No notes changed.');
        return { ...data, maps };
    }

    // IDs are local to a device. Match by saved revision, counting repeated
    // identical notes so a round trip preserves their original multiplicity.
    function additions(current, incoming, name = 'notes') {
        function record(n) {
            const { title, updated, version } = n;
            if (name === 'notes') return { title, text: n.text, updated, version };
            const pins = n.pins.map(({ x, y, name, category, text }) => ({ x, y, name, category, text }));
            return { title, updated, version, image: n.image, credit: n.credit, pins };
        }
        const key = n => JSON.stringify(record(n));
        const counts = new Map();
        for (const note of current) {
            const k = key(note);
            counts.set(k, (counts.get(k) || 0) + 1);
        }
        const result = [];
        for (const note of incoming) {
            const k = key(note);
            if (counts.get(k)) {
                counts.set(k, counts.get(k) - 1);
            } else {
                result.push(record(note));
            }
        }
        return result;
    }

    return { checkSize, encode, decode, additions, validate };
})();

if (typeof module !== 'undefined') module.exports = notebookBackup;
