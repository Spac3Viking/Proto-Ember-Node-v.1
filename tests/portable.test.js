'use strict';

const { revision, openText, filenameFor, maxBytes } = require('../public/portable/core');

test('a file opens as plain editable text with no stored identity', () => {
    const text = '🜃 Observe\n\n<script>example</script>\n';
    const draft = openText('Field notes.MD', Buffer.from(text.replace(/\n/g, '\r\n')));
    expect(draft).toEqual({ title: 'Field notes', text });
    expect(openText(filenameFor(draft.title), Buffer.from(draft.text))).toEqual(draft);
    expect(openText('notes.txt', Buffer.from('Æ')).text).toBe('Æ');
});

test('unsupported, binary, invalid UTF-8 and oversized files fail before editing', () => {
    expect(() => openText('a.html', Buffer.from('text'))).toThrow();
    expect(() => openText('a.md', Buffer.from([0]))).toThrow();
    expect(() => openText('a.txt', Buffer.from([255]))).toThrow();
    expect(() => openText('a.md', Buffer.alloc(maxBytes + 1))).toThrow();
});

test('downloads stay in a single Markdown filename', () => {
    expect(filenameFor('  ')).toBe('Untitled.md');
    expect(filenameFor('NUL')).toBe('_NUL.md');
    expect(filenameFor('../test:note')).toBe('.._test_note.md');
});

test('new saves and edits retain the body, never accept stale revisions or erase existing work', () => {
    const first = revision({ title: '', text: '  Æ  ' }, null, 100);
    expect(first).toEqual({ title: 'Untitled', text: '  Æ  ', version: 1, updated: 100 });
    const stored = { ...first, id: 4 };
    const second = revision({ ...stored, text: 'next' }, stored, 200);
    expect(second).toEqual({ ...stored, text: 'next', updated: 200, version: 2 });
    expect(() => revision(stored, second, 300)).toThrow(/changed/);
    expect(() => revision(stored, undefined, 300)).toThrow(/changed/);
    expect(() => revision({ ...stored, text: ' ' }, stored, 300)).toThrow(/Write/);
    expect(() => revision({ text: 'Æ'.repeat(maxBytes / 2 + 1) }, null, 300)).toThrow(/2 MiB/);
    expect(stored.text).toBe('  Æ  ');
});
