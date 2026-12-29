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

    function validate(notes) {
        if (!Array.isArray(notes) || !notes.length) throw new Error('No saved notes in this backup.');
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
    }

    async function encode(notes) {
        validate(notes);
        const data = { format, version: 1, created: new Date().toISOString(), notes };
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
        if (data?.format !== format || data.version !== 1 || !Number.isFinite(Date.parse(data.created))) {
            throw new Error('Unrecognized backup format or version.');
        }
        validate(data.notes);
        if (file.sha256 !== await digest(data)) throw new Error('Backup checksum mismatch. No notes changed.');
        return data;
    }

    // IDs are local to a device. Match by saved revision, counting repeated
    // identical notes so a round trip preserves their original multiplicity.
    function additions(current, incoming) {
        const key = n => JSON.stringify([n.updated, n.version, n.title, n.text]);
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
                const { title, text, updated, version } = note;
                result.push({ title, text, updated, version });
            }
        }
        return result;
    }

    return { checkSize, encode, decode, additions };
})();

if (typeof module !== 'undefined') module.exports = notebookBackup;
