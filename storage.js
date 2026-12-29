'use strict';

// Resolve writes only after commit. Read and check the revision under the same write lock.
function openNotebook() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ember-portable', 2);
        request.onupgradeneeded = event => {
            if (event.oldVersion < 1) {
                const notes = request.result.createObjectStore('notes', { keyPath: 'id', autoIncrement: true });
                notes.createIndex('recent', ['updated', 'id', 'title']);
            }
            const maps = request.result.createObjectStore('maps', { keyPath: 'id', autoIncrement: true });
            maps.createIndex('recent', ['updated', 'id', 'title']);
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Close other Ember tabs and reload.'));
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => db.close();
            resolve(notebookStore(db));
        };
    });
}

function notebookStore(db) {
    function read(start, name = 'notes') {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(name);
            tx.onabort = () => reject(tx.error);
            start(tx.objectStore(name), resolve);
        });
    }
    return {
        snapshot: () => new Promise((resolve, reject) => {
            const tx = db.transaction(['notes', 'maps']);
            const notes = tx.objectStore('notes').getAll();
            const maps = tx.objectStore('maps').getAll();
            tx.oncomplete = () => resolve({ notes: notes.result, maps: maps.result });
            tx.onabort = () => reject(new Error('Unable to read the notebook.'));
        }),
        restore: data => new Promise((resolve, reject) => {
            // Recheck the destination under the write lock. Even if the last
            // add fails, IndexedDB rolls back every addition in this batch.
            const tx = db.transaction(['notes', 'maps'], 'readwrite');
            const count = {};
            for (const name of ['notes', 'maps']) {
                const store = tx.objectStore(name);
                const request = store.getAll();
                request.onsuccess = () => {
                    const additions = notebookBackup.additions(request.result, data[name], name);
                    count[name] = additions.length;
                    for (const record of additions) store.add(record);
                };
            }
            tx.oncomplete = () => resolve(count);
            tx.onabort = () => reject(new Error('Restore failed. No notes changed. Check available storage.'));
        }),
        saveMap: (map, remove = false) => new Promise((resolve, reject) => {
            const tx = db.transaction('maps', 'readwrite');
            const maps = tx.objectStore('maps');
            const next = { ...map, updated: Date.now(), version: (map.version || 0) + 1 };
            let write;
            tx.oncomplete = () => resolve(remove ? null : { ...next, id: write.result });
            tx.onabort = () => reject(new Error('Atlas save failed. Check available storage.'));
            if (!map.id) {
                write = maps.add(next);
                return;
            }
            const current = maps.get(map.id);
            current.onsuccess = () => {
                if (current.result?.version !== map.version) {
                    reject(new Error('Image changed elsewhere. Reopen the Atlas before editing.'));
                    tx.abort();
                    return;
                }
                write = remove ? maps.delete(map.id) : maps.put(next);
            };
        }),
        list: (name = 'notes') => read((store, done) => {
            // Only read keys so long documents stay out of memory until opened.
            const cursor = store.index('recent').openKeyCursor(null, 'prev');
            const entries = [];
            cursor.onsuccess = () => {
                if (!cursor.result) return done(entries);
                const [updated, id, title] = cursor.result.key;
                entries.push({ updated, id, title });
                cursor.result.continue();
            };
        }, name),
        load: (id, name = 'notes') => read((store, done) => {
            const request = store.get(id);
            request.onsuccess = () => done(request.result);
        }, name),
        save: draft => new Promise((resolve, reject) => {
            const tx = db.transaction('notes', 'readwrite');
            const store = tx.objectStore('notes');
            let note, write;
            tx.oncomplete = () => resolve({ ...note, id: write.result });
            tx.onabort = () => reject(new Error('Browser save failed. Download a copy to keep your work.'));
            function commit(current) {
                try {
                    note = notebookCore.revision(draft, current, Date.now());
                    write = store.put(note);
                } catch (error) {
                    reject(error);
                    tx.abort();
                }
            }
            if (draft.id == null) return commit();
            const request = store.get(draft.id);
            request.onsuccess = () => commit(request.result);
        }),
    };
}
