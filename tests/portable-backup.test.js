'use strict';

const backup = require('../public/portable/backup');
const note = { id: 1, title: 'Field notes', text: '🜃\n\nÆ\n', updated: 123, version: 3 };
const pin = { name: 'Tower', category: 'Story', x: 0, y: 1, text: 'Look up.' };
const map = {
    id: 1, version: 1, updated: 456, title: 'Valley', credit: 'Sketch',
    image: 'data:image/png;base64,AAAA', pins: [pin],
};

test('Atlas-only backups round-trip independently and merge by content across local IDs', async () => {
    const bytes = await backup.encode([], [map]);
    const data = await backup.decode(bytes);
    expect(data.maps).toEqual([map]);
    expect(backup.additions([{ ...map, id: 3 }], data.maps, 'maps')).toEqual([]);
    const changed = { ...map, pins: [{ ...pin, text: 'New observation' }] };
    const additions = backup.additions([map], [changed], 'maps');
    expect(additions[0].pins).toEqual(changed.pins);
    expect(additions[0]).not.toHaveProperty('id');
});

test('rejects invalid points, missing text, remote images and duplicate image IDs', async () => {
    for (const p of [{ ...pin, x: -1 }, { ...pin, y: 1.1 }, { ...pin, text: null }]) {
        await expect(backup.encode([note], [{ ...map, pins: [p] }])).rejects.toThrow(/pin/);
    }
    await expect(backup.encode([], [{ ...map, image: 'https://example.org/photo.png' }])).rejects.toThrow();
    await expect(backup.encode([], [map, map])).rejects.toThrow();
});

test('Pass 06 checksums are verified before adding an empty Atlas', async () => {
    const data = { format: 'ember-node-notebook', version: 1, created: new Date().toISOString(), notes: [note] };
    const sha256 = require('node:crypto').createHash('sha256').update(JSON.stringify(data)).digest('hex');
    const restored = await backup.decode(Buffer.from(JSON.stringify({ data, sha256 })));
    expect(restored).toEqual({ ...data, maps: [] });
});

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
