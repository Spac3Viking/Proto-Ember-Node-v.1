'use strict';

// Resolve writes only after commit. Read and check the revision under the same write lock.
function openNotebook() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ember-portable', 3);
        request.onupgradeneeded = event => {
            if (event.oldVersion < 1) {
                const notes = request.result.createObjectStore('notes', { keyPath: 'id', autoIncrement: true });
                notes.createIndex('recent', ['updated', 'id', 'title']);
            }
            if (event.oldVersion < 2) {
                const maps = request.result.createObjectStore('maps', { keyPath: 'id', autoIncrement: true });
                maps.createIndex('recent', ['updated', 'id', 'title']);
            } else {
                const cursor = request.transaction.objectStore('maps').openCursor();
                cursor.onsuccess = () => {
                    if (!cursor.result) return;
                    const map = cursor.result.value;
                    cacheFormat.identifyPins([map]);
                    cursor.result.update(map);
                    cursor.result.continue();
                };
            }
            const state = request.result.createObjectStore('state');
            state.put({ meta: cacheFormat.blank(), revision: 0, generation: 0 }, 'active');
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Close other Ember tabs and reload.'));
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => db.close();
            const active = db.transaction('state').objectStore('state').get('active');
            active.onerror = () => reject(active.error);
            active.onsuccess = () => resolve(notebookStore(db, active.result.generation));
        };
    });
}

function notebookStore(db, generation) {
    // Check the cache generation under the same lock as the operation. An old
    // tab must never edit a same-numbered note in a newly loaded collection.
    function transact(names, mode, work, expected) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(['state', ...names], mode);
            const state = tx.objectStore('state');
            const current = state.get('active');
            let result;
            tx.onabort = () => reject(new Error('Storage interrupted or full. No changes made.'));
            tx.oncomplete = () => resolve(result);
            function fail(error) {
                try { tx.abort(); }
                catch (aborted) {
                    // An interruption may have already initiated rollback.
                    if (aborted.name === 'InvalidStateError') return;
                    reject(aborted);
                }
                reject(error);
            }
            current.onsuccess = () => {
                const info = current.result;
                if (generation !== info.generation || (expected != null && info.revision !== expected)) {
                    fail(new Error('Cache changed elsewhere. Keep a copy of any draft and reload.'));
                    return;
                }
                try {
                    work(tx, info, value => { result = value; }, fail);
                } catch (error) { fail(error); }
            };
        });
    }
    function touch(tx, info) {
        info.revision++;
        info.meta.modified = Date.now();
        tx.objectStore('state').put(info, 'active');
    }
    function read(start, name = 'notes') {
        return transact([name], 'readonly', (tx, info, done) => start(tx.objectStore(name), done));
    }
    function collect(tx, info, done) {
        const notes = tx.objectStore('notes').getAll();
        const maps = tx.objectStore('maps').getAll();
        maps.onsuccess = () => done({ notes: notes.result, maps: maps.result, meta: info.meta });
    }
    return {
        info: () => transact([], 'readonly', (tx, info, done) => {
            const key = tx.objectStore('state').getKey('previous');
            key.onsuccess = () => done({ ...info, recovery: !!key.result });
        }),
        snapshot: expected => transact(['notes', 'maps'], 'readonly', (tx, info, done) => collect(tx, info, done), expected),
        previous: () => transact([], 'readonly', (tx, info, done) => {
            const previous = tx.objectStore('state').get('previous');
            previous.onsuccess = () => done(previous.result);
        }),
        describe: (values, expected) => transact([], 'readwrite', (tx, info) => {
            if (cacheFormat.fields.every(key => info.meta[key] === values[key])) return;
            info.meta = cacheFormat.metadata({ ...info.meta, ...values });
            touch(tx, info);
        }, expected),
        async replace(next, expected) {
            cacheFormat.validate(next);
            const updated = await transact(['notes', 'maps'], 'readwrite', (tx, info, done, fail) => {
                collect(tx, info, previous => {
                    try {
                        const state = tx.objectStore('state');
                        state.put(previous, 'previous');
                        const dangling = cacheFormat.missing(next);
                        for (const name of ['notes', 'maps']) {
                            const target = tx.objectStore(name);
                            target.clear();
                            for (const record of next[name]) target.add(record);
                            // Advance the auto-increment counter beyond deleted targets
                            // on a fresh device so a later addition cannot hijack a link.
                            const prefix = name === 'notes' ? 'note:' : 'image:';
                            let reserve = 0;
                            for (const ref of dangling) {
                                if (ref.startsWith(prefix)) reserve = Math.max(reserve, Number(ref.slice(prefix.length)));
                            }
                            if (reserve) {
                                target.add({ id: reserve });
                                target.delete(reserve);
                            }
                        }
                        state.put({ meta: next.meta, revision: info.revision + 1, generation: info.generation + 1 }, 'active');
                        done(info.generation + 1);
                    } catch (error) { fail(error); }
                });
            }, expected);
            generation = updated;
        },
        remove: (name, record, expected) => transact([name], 'readwrite', (tx, info, done, fail) => {
            const table = tx.objectStore(name);
            const current = table.get(record.id);
            current.onsuccess = () => {
                if (current.result?.version !== record.version) {
                    fail(new Error('Record changed. Reopen it before deleting.'));
                    return;
                }
                touch(tx, info);
                table.delete(record.id);
            };
        }, expected),
        saveMap: map => transact(['maps'], 'readwrite', (tx, info, done, fail) => {
            touch(tx, info);
            const maps = tx.objectStore('maps');
            const next = { ...map, updated: Date.now(), version: (map.version || 0) + 1 };
            function finish(write) {
                write.onsuccess = () => done({ ...next, id: write.result });
            }
            if (!map.id) {
                finish(maps.add(next));
                return;
            }
            const current = maps.get(map.id);
            current.onsuccess = () => {
                if (current.result?.version !== map.version) {
                    fail(new Error('Image changed elsewhere. Reopen the Atlas before editing.'));
                    return;
                }
                finish(maps.put(next));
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
        save: draft => transact(['notes'], 'readwrite', (tx, info, done, fail) => {
            const store = tx.objectStore('notes');
            function commit(current) {
                try {
                    const note = notebookCore.revision(draft, current, Date.now());
                    const write = store.put(note);
                    write.onsuccess = () => done({ ...note, id: write.result });
                    touch(tx, info);
                } catch (error) { fail(error); }
            }
            if (draft.id == null) return commit();
            const request = store.get(draft.id);
            request.onsuccess = () => commit(request.result);
        }),
    };
}
