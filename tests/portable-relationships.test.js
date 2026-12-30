'use strict';

const format = require('../public/portable/cache-format');
const { unpack, pack } = require('../public/portable/zip');
const { handoffSource, handoffText, revision } = require('../public/portable/core');
const { groups, colors, templates, valid } = require('../public/portable/vocabulary');
const fs = require('node:fs');
const png = fs.readFileSync(require.resolve('../public/portable/icon-180.png')).toString('base64');

function example() {
    const common = { version: 1, updated: 4 };
    const notes = [
        { ...common, id: 1, title: 'Public', text: 'Morning', links: ['note:2', 'image:1'] },
        { ...common, id: 2, title: 'Renamed', text: 'secret phrase', source: 'private.txt', links: ['note:1'] },
    ];
    const mark = { group: 'elemental', ...groups.elemental[3], color: 'red' };
    const pins = [{ id: crypto.randomUUID(), x: .3, y: .2, name: 'Point', category: '', text: 'Pin text', mark,
        links: ['note:2', 'note:1', 'image:1'] }];
    const maps = [{ ...common, id: 1, title: 'Scene', image: 'data:image/png;base64,' + png, credit: '', pins }];
    return { meta: format.blank(), notes, maps };
}

test('cyclic references, original text name, styles and shared records survive a ZIP exchange', () => {
    const sample = example();
    const bytes = format.encode(sample);
    const files = unpack(bytes);
    expect(files.size).toBe(6);
    expect(Buffer.from(files.get('notes/2.txt')).toString()).toBe('secret phrase');
    expect(Buffer.from(files.get('README.md')).toString()).toContain('[note:2](notes/2.txt)');
    expect(format.decode(bytes)).toEqual(sample);
    const updated = revision({ ...sample.notes[1], title: 'Other name' }, sample.notes[1], 6);
    expect(updated.source).toBe('private.txt');
    expect(updated.links).toEqual(['note:1']);
    expect(format.references(sample).get('note:2')).toHaveLength(2);
    sample.notes.pop();
    expect(format.missing(format.decode(format.encode(sample)))).toEqual(['note:2']);
});

test('only the small marker vocabulary and six named colors are accepted', () => {
    expect(groups.futhark).toHaveLength(24);
    expect(groups.elemental.map(s => s.char).join('')).toBe('🜃🜁🜄🜂Æ');
    expect(groups.markers).toHaveLength(19);
    expect(Object.keys(colors)).toEqual(['amber', 'green', 'blue', 'red', 'violet', 'white']);
    for (const [group, symbols] of Object.entries(groups)) {
        for (const item of symbols) expect(valid({ ...item, group, color: 'violet' })).toBe(true);
    }
    const cache = example();
    const pin = cache.maps[0].pins[0];
    pin.mark.color = 'bad';
    expect(() => format.encode(cache)).toThrow();
    pin.mark.color = 'white';
    pin.mark.group = 'hermetic';
    expect(() => format.encode(cache)).toThrow();
});

test('version 1 caches remain readable and malformed references are rejected', () => {
    const sample = example();
    sample.notes = [];
    const pin = sample.maps[0].pins[0];
    delete pin.links;
    delete pin.mark;
    const files = unpack(format.encode(sample));
    const meta = JSON.parse(Buffer.from(files.get('cache.json')));
    meta.version = 1;
    files.set('cache.json', Buffer.from(JSON.stringify(meta)));
    expect(format.decode(pack(files))).toEqual(sample);
    for (const links of [['note:0'], ['note:1', 'note:1'], ['image:../x'], ['https://example.org'], [123]]) {
        pin.links = links;
        expect(() => format.encode(sample)).toThrow();
    }
});

test('handoff of a parent and pin does not include linked material, names, markers or reference IDs', () => {
    const cache = example();
    const text = handoffText('Review', [handoffSource(cache.notes[0]), handoffSource(cache.maps[0].pins[0], true)]);
    expect(text).toContain('Morning');
    expect(text).toContain('Pin text');
    expect(text).not.toMatch(/private|secret|Scene|note:|image:|Renamed|🜂/);
});

test('the five Markdown templates are ordinary editable drafts', () => {
    expect(templates).toHaveLength(5);
    for (const text of templates) {
        expect(text).toMatch(/^# /);
        const note = revision({ title: 'Mine', text: text + 'My observation' }, null, 42);
        expect(note.text).toContain('My observation');
        expect(text).not.toContain('My observation');
    }
});
