const version = "49d8e6539e1d39746e811ff9ef671e800553edb29a6233cbdaabafa3a0e19af0";
const assets = ["style.css","ember-node-icon.png","atlas.js","handoff.js","core.js","backup.js","storage.js","notebook.js","notebook.css","offline.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","index.html"];
'use strict';

// The build embeds the exact asset list and its version before this script.
const scope = self.registration.scope;
const prefix = 'ember-portable:' + scope + ':';
const cacheName = prefix + version;
const urls = new Set(assets.map(path => new URL(path, scope).href));
const index = new URL('index.html', scope).href;

self.addEventListener('install', event => {
    // Keep the old worker in control until the new shell is complete and all tabs close.
    event.waitUntil(caches.open(cacheName).then(cache =>
        cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })))
    ));
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) {
            if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (request.mode === 'navigate') url.search = '';
    const key = url.href === scope ? index : url.href;
    if (!urls.has(key)) return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        return (await cache.match(key)) || fetch(request);
    })());
});
