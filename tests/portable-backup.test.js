'use strict';

const backup = require('../public/portable/backup');
const note = { id: 1, title: 'Field notes', text: '🜃\n\nÆ\n', updated: 123, version: 3 };

test('notebook file preserves the complete saved records and detects corruption', async () => {
    const notes = [note, { ...note, id: 2, text: 'Second' }];
    const bytes = await backup.encode(notes);
    expect((await backup.decode(bytes)).notes).toEqual(notes);
    const file = JSON.parse(new TextDecoder().decode(bytes));
    file.data.notes[0].text = 'changed';
    await expect(backup.decode(Buffer.from(JSON.stringify(file)))).rejects.toThrow(/checksum/);
    file.data.version++;
    await expect(backup.decode(Buffer.from(JSON.stringify(file)))).rejects.toThrow(/version/);
    await expect(backup.decode(bytes.slice(0, -3))).rejects.toThrow(/Cannot read/);
});

test('rejects invalid, oversized and ambiguous records', async () => {
    for (const notes of [[], [note, note], [null], [{ ...note, updated: -1 }],
        [{ ...note, text: 123 }], [{ ...note, text: 'a'.repeat(2097153) }]]) {
        await expect(backup.encode(notes)).rejects.toThrow();
    }
    expect(() => backup.checkSize(64 * 1024 * 1024 + 1)).toThrow(/64 MiB/);
    await expect(backup.decode(Buffer.from([255]))).rejects.toThrow(/Cannot read/);
});

test('a merge preserves collisions and duplicate counts and never writes foreign IDs', () => {
    const incoming = [note, { ...note, id: 2 }, { ...note, id: 3, text: 'other' }];
    const current = [{ ...note, id: 9 }, { ...note, text: 'local' }];
    const additions = backup.additions(current, incoming);
    expect(additions.map(n => n.text)).toEqual([note.text, 'other']);
    expect(additions[0]).not.toHaveProperty('id');
    expect(backup.additions([...current, ...additions], incoming)).toEqual([]);
});
