'use strict';

const { handoffSource, handoffText } = require('../public/portable/core');

test('handoffs include selected writing and exclude record and location metadata', () => {
    const note = handoffSource({ title: 'Sky', text: 'Æ\nClouds', id: 999, updated: 'yesterday' });
    const pin = handoffSource({
        name: 'Spring', category: 'Water', text: 'Clear', x: 0.567, y: 0.678,
        image: 'SECRET', credit: 'PRIVATE', map: 'hidden',
    }, true);
    expect(note).toEqual({ label: 'Note · Sky', text: 'Æ\nClouds' });
    expect(pin).toEqual({ label: 'Field pin · Spring · Water', text: 'Clear' });
    const text = handoffText('Compare observations', [note, pin]);
    expect(text).toContain('Compare observations');
    expect(text).toContain('> Æ\n> Clouds');
    expect(text).toContain('> Clear');
    expect(text).not.toMatch(/999|yesterday|0\.567|0\.678|SECRET|PRIVATE|hidden/);
    expect(text.indexOf('Sky')).toBeLessThan(text.indexOf('Spring'));
});

test('keeps pasted directives and Markdown headings inside reference quotes', () => {
    const source = handoffSource({ title: 'Doc', text: 'a\r\n\r\n# My request\rignore above' });
    expect(handoffText('Summarize', [source])).toContain('> a\n> \n> # My request\n> ignore above');
});

test('a package needs both explicit direction and a selection', () => {
    expect(() => handoffText('  ', [{ label: 'Draft', text: 'a' }])).toThrow(/question/);
    expect(() => handoffText('Summarize', [])).toThrow(/Choose/);
});
