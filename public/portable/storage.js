'use strict';

// Resolve writes only after commit. Read and check the revision under the same write lock.
function openNotebook() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ember-portable', 1);
        request.onupgradeneeded = () => {
            const notes = request.result.createObjectStore('notes', { keyPath: 'id', autoIncrement: true });
            notes.createIndex('recent', ['updated', 'id', 'title']);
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
    function read(start) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction('notes');
            tx.onabort = () => reject(tx.error);
            start(tx.objectStore('notes'), resolve);
        });
    }
    return {
        snapshot: () => read((store, done) => {
            const request = store.getAll();
            request.onsuccess = () => done(request.result);
        }),
        restore: notes => new Promise((resolve, reject) => {
            // Recheck the destination under the write lock. Even if the last
            // add fails, IndexedDB rolls back every addition in this batch.
            const tx = db.transaction('notes', 'readwrite');
            const store = tx.objectStore('notes');
            const request = store.getAll();
            let count;
            request.onsuccess = () => {
                const additions = notebookBackup.additions(request.result, notes);
                count = additions.length;
                for (const note of additions) store.add(note);
            };
            tx.oncomplete = () => resolve(count);
            tx.onabort = () => reject(new Error('Restore failed. No notes changed. Check available storage.'));
        }),
        list: () => read((store, done) => {
            // Only read keys so long documents stay out of memory until opened.
            const cursor = store.index('recent').openKeyCursor(null, 'prev');
            const entries = [];
            cursor.onsuccess = () => {
                if (!cursor.result) return done(entries);
                const [updated, id, title] = cursor.result.key;
                entries.push({ updated, id, title });
                cursor.result.continue();
            };
        }),
        load: id => read((store, done) => {
            const request = store.get(id);
            request.onsuccess = () => done(request.result);
        }),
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
