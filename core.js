'use strict';

// Pure notebook rules. The host owns storage, I/O and the clock.
const notebookCore = (() => {
    const maxBytes = 2 * 1024 * 1024;

    function openText(filename, bytes) {
        if (!/\.(md|txt)$/i.test(filename) || bytes.byteLength > maxBytes) {
            throw new Error('Choose a Markdown or text file up to 2 MiB.');
        }
        let text;
        try {
            text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch {
            throw new Error('This file needs to be UTF-8 text.');
        }
        if (text.includes('\0')) throw new Error('This file contains binary data.');
        return {
            title: filename.replace(/\.[^.]+$/, ''),
            text: text.replace(/\r\n?/g, '\n'),
        };
    }

    function filenameFor(title) {
        const name = Array.from(title.trim().replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, '_'))
            .slice(0, 55).join('').replace(/[. ]+$/, '') || 'Untitled';
        return (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? '_' : '') + name + '.md';
    }

    function revision(draft, current, now) {
        if (draft.id != null && (!current || current.id !== draft.id || current.version !== draft.version)) {
            throw new Error('This copy changed elsewhere. Download your edits before reopening it.');
        }
        if (!draft.text.trim()) throw new Error('Write something before saving.');
        if (new TextEncoder().encode(draft.text).length > maxBytes) {
            throw new Error('Over 2 MiB. Download your work and split it into smaller notes.');
        }
        return {
            ...(current ? { id: current.id } : {}),
            title: draft.title.trim() || 'Untitled',
            text: draft.text,
            version: current ? current.version + 1 : 1,
            updated: now,
        };
    }

    return { maxBytes, openText, filenameFor, revision };
})();

if (typeof module !== 'undefined') module.exports = notebookCore;
