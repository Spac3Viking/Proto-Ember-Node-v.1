'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const build = require('../scripts/build-portable');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ember-pages-'));
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
const scope = 'https://example.org/nested/project/';
beforeAll(() => build(dir));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

test('the static package includes only portable assets and resolves under a project path', () => {
    const manifest = JSON.parse(read('manifest.webmanifest'));
    expect(manifest).toMatchObject({ scope: './', start_url: './', display: 'standalone' });
    expect(manifest.icons.map(icon => icon.sizes)).toEqual(['192x192', '512x512']);
    for (const icon of manifest.icons) {
        const png = fs.readFileSync(path.join(dir, icon.src));
        expect(icon.sizes).toBe(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20));
    }
    const html = read('index.html');
    expect(html).toContain('src="offline.js"');
    for (const [, file] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        expect(new URL(file, scope).href.startsWith(scope)).toBe(true);
        expect(fs.existsSync(path.join(dir, file))).toBe(true);
    }
    expect(fs.readdirSync(dir).sort()).toEqual([
        '.nojekyll', 'atlas.js', 'backup.js', 'cache-format.js', 'cache.js', 'core.js', 'handoff.js', 'icon-180.png', 'icon-192.png',
        'icon-512.png', 'index.html', 'manifest.webmanifest', 'notebook.css',
        'notebook.js', 'offline.js', 'relationships.js', 'storage.js', 'style.css', 'sw.js', 'vocabulary.js', 'zip.js',
    ]);
});

test('worker precaches the shell, serves offline launches and leaves other sites and private requests alone', async () => {
    const handlers = {};
    const cache = { addAll: jest.fn(), match: jest.fn(key => key) };
    const caches = {
        open: async () => cache,
        keys: async () => ['other', 'ember-portable:' + scope + ':old', 'ember-portable:https://example.org/another/:old'],
        delete: jest.fn(),
    };
    const self = {
        registration: { scope }, clients: { claim: jest.fn() },
        addEventListener: (name, handler) => { handlers[name] = handler; },
    };
    vm.runInNewContext(read('sw.js'), { self, caches, URL, Request });
    let pending;
    const event = { waitUntil: task => { pending = task; } };
    handlers.install(event);
    await pending;
    const assets = cache.addAll.mock.calls[0][0].map(request => request.url);
    expect(assets.sort()).toEqual(fs.readdirSync(dir).filter(file => !['sw.js', '.nojekyll'].includes(file))
        .map(file => scope + file).sort());
    handlers.activate(event);
    await pending;
    expect(caches.delete.mock.calls).toEqual([['ember-portable:' + scope + ':old']]);
    const respondWith = jest.fn();
    for (const url of [scope + 'api/notes', 'https://example.org/other/']) {
        handlers.fetch({ request: new Request(url), respondWith });
    }
    handlers.fetch({ request: new Request(scope, { method: 'POST' }), respondWith });
    expect(respondWith).not.toHaveBeenCalled();
    handlers.fetch({ request: { url: scope + '?launch', mode: 'navigate', method: 'GET' }, respondWith });
    await expect(respondWith.mock.calls[0][0]).resolves.toBe(scope + 'index.html');
});
