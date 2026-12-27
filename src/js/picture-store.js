  /* pictures live in the browser's own database, beside the save */
  const Pics = (function () {
    let dbp = null;
    const mem = new Map(), urls = new Map();
    function open() {
      if (dbp) return dbp;
      dbp = new Promise((res) => {
        try {
          const rq = indexedDB.open('goodstanding', 1);
          rq.onupgradeneeded = () => { rq.result.createObjectStore('pics'); };
          rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
        } catch (e) { res(null); }
      });
      return dbp;
    }
    function drop(key) { const u = urls.get(key); if (u) { URL.revokeObjectURL(u); urls.delete(key); } }
    /* Done once it is on the disk. Until then no life says that it has this picture, because the page may be closed at any moment.
       theirs: it came out of the safe, so it needn't go back in */
    async function put(key, blob, theirs) {
      mem.set(key, blob); drop(key); if (!theirs) Safe.drew(key);
      const db = await open(); if (!db) return;
      await new Promise((res) => {
        try { const t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => res(); t.objectStore('pics').put(blob, key); } catch (e) { res(); /* memory only */ }
      });
    }
    const get = async (key) => (await here(key)) || Safe.find(key);
    async function here(key) {
      if (mem.has(key)) return mem.get(key);
      const db = await open(); if (!db) return null;
      return new Promise((res) => {
        try { const rq = db.transaction('pics').objectStore('pics').get(key); rq.onsuccess = () => { if (rq.result) mem.set(key, rq.result); res(rq.result || null); }; rq.onerror = () => res(null); }
        catch (e) { res(null); }
      });
    }
    async function url(key) { if (urls.has(key)) return urls.get(key); const b = await get(key); if (!b) return ''; const u = URL.createObjectURL(b); urls.set(key, u); return u; }
    async function del(key) { mem.delete(key); drop(key); const db = await open(); if (db) { try { db.transaction('pics', 'readwrite').objectStore('pics').delete(key); } catch (e) { /* gone anyway */ } } }
    async function clear() { mem.clear(); urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); const db = await open(); if (db) { try { db.transaction('pics', 'readwrite').objectStore('pics').clear(); } catch (e) { /* gone anyway */ } } }
    /* every picture of one life. Their keys all begin with its id */
    const mine = (gid) => (k) => k.indexOf(gid + ':') === 0, span = (gid) => IDBKeyRange.bound(gid + ':', gid + ';', false, true);
    async function forget(gid) {
      [...mem.keys()].filter(mine(gid)).forEach((k) => mem.delete(k)); [...urls.keys()].filter(mine(gid)).forEach(drop);
      const db = await open(); if (db) { try { db.transaction('pics', 'readwrite').objectStore('pics').delete(span(gid)); } catch (e) { /* gone anyway */ } }
    }
    /* what the pictures of a life that are on this device are called */
    async function names(gid) {
      const out = new Set([...mem.keys()].filter(mine(gid))), db = await open();
      if (db) await new Promise((res) => { try { const rq = db.transaction('pics').objectStore('pics').getAllKeys(span(gid)); rq.onsuccess = () => { rq.result.forEach((k) => out.add(k)); res(); }; rq.onerror = () => res(); } catch (e) { res(); } });
      return [...out].map((k) => k.slice(gid.length + 1));
    }
    /* Copies them for a life that splits off. `wanted` says which still have a place in it. One that this page still has in hand comes along even when
       another window has cleared it away on the disk */
    async function copy(from, to, wanted) {
      const ok = (k) => wanted(k.slice(from.length + 1)), name = (k) => to + k.slice(from.length);
      [...mem.keys()].filter(mine(from)).filter(ok).forEach((k) => mem.set(name(k), mem.get(k)));
      const db = await open(); if (!db) return;
      await new Promise((res) => {
        try {
          const t = db.transaction('pics', 'readwrite'), store = t.objectStore('pics'), rq = store.openCursor(span(from)), seen = new Set();
          rq.onsuccess = () => {
            const c = rq.result; if (c) { seen.add(c.key); if (ok(c.key)) store.put(c.value, name(c.key)); c.continue(); return; }
            [...mem.keys()].filter(mine(from)).filter((k) => ok(k) && !seen.has(k)).forEach((k) => store.put(mem.get(k), name(k)));
          };
          t.oncomplete = t.onerror = t.onabort = () => res();
        } catch (e) { res(); }
      });
    }
    return { put: put, get: get, url: url, del: del, clear: clear, forget: forget, copy: copy, names: names, peek: (key) => urls.get(key) || '' };
  })();

