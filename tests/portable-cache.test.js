'use strict';

const AdmZip = require('adm-zip');
const format = require('../public/portable/cache-format');
const zip = require('../public/portable/zip');
const fs = require('node:fs');
const path = require('node:path');

function sample() {
    const pin = { id: crypto.randomUUID(), name: 'Creek', category: 'Water', text: 'Check after rain.', x: 0, y: 1 };
    const png = fs.readFileSync(path.join(__dirname, '../public/portable/icon-180.png'));
    return {
        meta: { ...format.blank(), title: 'Trial', author: 'Jake', type: 'Field', classification: 'Real' },
        notes: [{ id: 7, version: 3, updated: 2, title: '../Renamed', text: '\ufeffÆ\n  🜃\n' }],
        maps: [{ id: 7, version: 1, updated: 1, title: 'Sketch', credit: 'Local',
            image: 'data:image/png;base64,' + png.toString('base64'), pins: [pin] }],
    };
}

test('a cache opens in independent ZIP tooling and preserves IDs, Unicode, titles and stored bytes', () => {
    const cache = sample();
    const bytes = format.encode(cache);
    const reader = new AdmZip(Buffer.from(bytes));
    expect(reader.getEntries().map(e => e.entryName).sort()).toEqual([
        'README.md', 'atlas/7.json', 'cache.json', 'images/7.png', 'notes/7.md',
    ]);
    expect(reader.readFile('notes/7.md').toString()).toBe(cache.notes[0].text);
    expect(reader.readFile('images/7.png').toString('base64')).toBe(cache.maps[0].image.split(',')[1]);
    expect(reader.readFile('README.md').toString()).toContain('Check after rain.');
    expect(format.decode(bytes)).toEqual(cache);
});

test('empty caches and repeated saves preserve identity and timestamps', () => {
    const cache = { meta: format.blank(), notes: [], maps: [] };
    expect(format.decode(format.encode(cache))).toEqual(cache);
    expect(format.encode(cache)).toEqual(format.encode(cache));
});

test('rejects truncated, changed, compressed and oversized ZIPs', () => {
    const bytes = format.encode(sample());
    expect(() => format.decode(bytes.slice(1))).toThrow();
    bytes[45] ^= 1;
    expect(() => format.decode(bytes)).toThrow();
    const archive = new AdmZip();
    archive.addFile('cache.json', Buffer.from('a'.repeat(1024)));
    expect(() => format.decode(archive.toBuffer())).toThrow();
    expect(() => zip.pack(new Map([['cache.json', { length: 64 * 1024 * 1024 }]]))).toThrow(/64 MiB/);
    expect(() => zip.pack({ size: 4097 })).toThrow(/4,096/);
});

test('rejects unsafe paths even when local and directory names agree', () => {
    const bytes = Buffer.from(format.encode(sample()));
    for (const offset of [bytes.indexOf('notes/7.md'), bytes.lastIndexOf('notes/7.md')]) {
        bytes.write('../bad.txt', offset);
    }
    expect(() => format.decode(bytes)).toThrow();
});

test('rejects missing records, extra files, duplicate IDs and invalid pin coordinates', () => {
    const files = zip.unpack(format.encode(sample()));
    const modify = (key, change) => {
        const copy = new Map(files);
        const data = JSON.parse(Buffer.from(files.get(key)));
        change(data);
        copy.set(key, Buffer.from(JSON.stringify(data)));
        expect(() => format.decode(zip.pack(copy))).toThrow();
    };
    modify('cache.json', m => { m.version = 99; });
    modify('cache.json', m => { m.notes[0].path = '../untitled.md'; });
    modify('cache.json', m => { m.meta.id = 'bad'; });
    modify('atlas/7.json', a => { a.pins[0].x = 1.01; });
    modify('atlas/7.json', a => { a.pins.push(a.pins[0]); });
    const cache = sample();
    cache.notes.push(cache.notes[0]);
    expect(() => format.encode(cache)).toThrow();
    const extra = new Map(files);
    extra.set('notes/8.md', Buffer.from('extra'));
    expect(() => format.decode(zip.pack(extra))).toThrow();
    files.delete('images/7.png');
    expect(() => format.decode(zip.pack(files))).toThrow();
});
