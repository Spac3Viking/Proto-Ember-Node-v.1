'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// Publish only this allowlist. No desktop backend, records or repository metadata.
function buildPortable(destination) {
    const root = path.join(__dirname, '../public');
    const portable = path.join(root, 'portable');
    const files = new Map();
    for (const name of ['style.css', 'ember-node-icon.png']) {
        files.set(name, fs.readFileSync(path.join(root, name)));
    }
    for (const name of ['atlas.js', 'handoff.js', 'core.js', 'backup.js', 'storage.js', 'notebook.js', 'notebook.css', 'offline.js',
        'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) {
        files.set(name, fs.readFileSync(path.join(portable, name)));
    }
    const html = fs.readFileSync(path.join(portable, 'index.html'), 'utf8')
        .replaceAll('../ember-node-icon.png', 'ember-node-icon.png')
        .replace('../style.css', 'style.css')
        .replace('<!-- offline-entry -->', '<script defer src="offline.js"></script>');
    files.set('index.html', html);
    const worker = fs.readFileSync(path.join(__dirname, 'portable-worker.js'), 'utf8');
    const assets = JSON.stringify([...files.keys()]);
    const hash = createHash('sha256').update(assets).update(worker);
    for (const data of files.values()) hash.update(data);
    files.set('sw.js', `const version = "${hash.digest('hex')}";\nconst assets = ${assets};\n` + worker);
    files.set('.nojekyll', '');
    fs.mkdirSync(destination, { recursive: true });
    for (const [name, data] of files) fs.writeFileSync(path.join(destination, name), data);
}

if (require.main === module) buildPortable(path.join(__dirname, '../dist/portable'));
module.exports = buildPortable;
