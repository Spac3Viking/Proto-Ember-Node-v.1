'use strict';

// Optional integration checks. Use a separate Playwright installation on NODE_PATH.
// Only the freshly built shell is served. Both browser contexts are disposable.
const { chromium } = require('playwright-core');
const express = require('express');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const build = require('./build-portable');

async function check(browser, url, root) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    async function open() {
        const page = await ctx.newPage();
        page.setDefaultTimeout(6000);
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(url);
        await page.waitForSelector('#offline:text("Ready offline")');
        await page.waitForSelector('#save:enabled');
        return page;
    }
    const p = await open();
    const click = id => p.click('#' + id);
    const wait = () => p.waitForSelector('#save:enabled');
    const snapshot = () => p.evaluate(() => store.snapshot());
    const previous = () => p.evaluate(() => store.previous());
    async function replace() {
        await p.selectOption('#protection', 'skip');
        await click('replace');
        await wait();
    }
    async function reopen() {
        await p.reload();
        await wait();
    }

    await ctx.setOffline(true);
    const empty = await snapshot();
    await p.fill('#text', 'Observation');
    await click('about');
    await p.keyboard.press('Escape');
    await click('new-cache');
    assert.equal(await p.inputValue('#text'), 'Observation');
    assert.equal(await p.isVisible('#cache-dialog'), false);
    await click('save');
    await wait();
    await click('atlas-tab');
    await p.setInputFiles('#image-file', path.join(root, 'icon-192.png'));
    await p.tap('#scene');
    await p.fill('#pin-name', 'Creek');
    await click('save-pin');
    await p.waitForSelector('#markers button');
    await click('notes-tab');
    await click('cache-info');
    await p.fill('#meta-title', 'Test cache');
    await click('apply-info');
    await wait();
    const full = await snapshot();
    assert.equal(full.meta.id, empty.meta.id);
    assert(full.maps[0].pins[0].id);

    await click('backup');
    const [download] = await Promise.all([p.waitForEvent('download'), click('save-backup')]);
    const file = await download.path();
    await click('close-cache');
    assert.deepEqual(await snapshot(), full);
    const stale = await open();
    await stale.fill('#text', 'Other tab');
    await click('new-cache');
    await click('close-cache');
    assert.deepEqual(await snapshot(), full);
    await click('new-cache');
    await replace();
    const next = await snapshot();
    assert.equal(next.notes.length, 0);
    assert.notEqual(next.meta.id, empty.meta.id);
    await stale.click('#save');
    await stale.waitForSelector('#status:text("elsewhere")');
    assert.equal(await stale.inputValue('#text'), 'Other tab');

    for (const failure of ['interrupt', 'quota']) {
        await click('recover');
        await p.evaluate(mode => {
            const prototype = IDBObjectStore.prototype;
            const original = prototype.add;
            prototype.add = function (...args) {
                if (this.name !== 'maps') return original.apply(this, args);
                prototype.add = original;
                if (mode === 'quota') throw new DOMException('Quota reached', 'QuotaExceededError');
                const result = original.apply(this, args);
                this.transaction.abort();
                return result;
            };
        }, failure);
        await replace();
        assert(await p.isVisible('#cache-dialog'));
        await click('close-cache');
        await reopen();
        assert.deepEqual(await snapshot(), next);
        assert.deepEqual(await previous(), full);
    }

    await click('recover');
    await replace();
    assert.deepEqual(await snapshot(), full);
    await click('recover');
    await replace();
    assert.deepEqual(await snapshot(), next);
    await p.setInputFiles('#backup-file', file);
    await p.waitForSelector('#cache-dialog[open]');
    await replace();
    assert(!await p.isVisible('#cache-dialog'), await p.innerText('#cache-dialog [role=alert]'));
    await reopen();
    assert.deepEqual(await snapshot(), full);
    assert.deepEqual(await previous(), next);
    await click('attach');
    await p.waitForSelector('#attachments[open]');
    await p.setInputFiles('#attachment-file', {
        name: 'field-slip.txt', mimeType: 'text/plain', buffer: Buffer.from('private field slip'),
    });
    await p.waitForSelector('#note-links .link-row');
    await click('done-links');
    await click('save');
    await wait();
    await click('handoff');
    await p.fill('#question', 'Review');
    await p.selectOption('#pick-note', String(full.notes[0].id));
    await click('review');
    assert.match(await p.inputValue('#package-text'), /Observation/);
    assert.doesNotMatch(await p.inputValue('#package-text'), /private field slip|field-slip/);
    await click('close-exchange');
    await click('atlas-tab');
    await p.tap('#markers button');
    await p.tap('#mark-picker summary');
    await p.tap('#symbols details:nth-child(3) summary');
    await p.locator('[data-group="futhark"]').first().tap();
    await p.tap('[data-color="green"]');
    await p.selectOption('#pin-links select', 'note:' + full.notes[0].id);
    await click('save-pin');
    await p.waitForSelector('#pin-dialog', { state: 'hidden' });
    const linked = await snapshot();
    assert.equal(linked.maps[0].pins[0].mark.char, 'ᚠ');
    assert.equal(linked.maps[0].pins[0].mark.color, 'green');
    await p.tap('#markers button');
    await p.tap('#pin-links .link-row button:first-child');
    await wait();
    await p.fill('#text', 'unsaved parent draft');
    await click('attach');
    await p.tap('#note-links .link-row button:first-child');
    await wait();
    assert.equal(await p.inputValue('#text'), 'private field slip');
    await click('trail');
    await p.waitForSelector('#attachments[open]');
    assert.equal(await p.inputValue('#text'), 'unsaved parent draft');
    await click('done-links');
    await click('save');
    await wait();
    await click('trail');
    await p.waitForSelector('#pin-dialog[open]');
    assert.equal(await p.inputValue('#pin-name'), 'Creek');
    assert.deepEqual(errors, []);
    console.log('PASS offline recovery, stale tab, simulated quota failure, links, markers, drafts and handoff privacy');
}

async function main() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ember-shell-'));
    let server, browser;
    try {
        build(root);
        server = express().use('/test', express.static(root)).listen(0, '127.0.0.1');
        await once(server, 'listening');
        browser = await chromium.launch({ channel: process.env.EMBER_TEST_BROWSER || 'msedge', args: ['--disable-gpu'] });
        await check(browser, 'http://127.0.0.1:' + server.address().port + '/test/', root);
    } finally {
        if (browser) await browser.close();
        if (server) server.close();
        fs.rmSync(root, { recursive: true, force: true });
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
