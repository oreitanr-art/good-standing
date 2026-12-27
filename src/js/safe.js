  /* ---------- the safe ----------
     Only the page at the owner's own address has this file. There every life, its pictures, the wants and the settings are also kept on the
     server, sealed with a key that never leaves this browser, so that they are the same on all the owner's devices and outlive each of them.
     The Venice key, the 18+ tick and what has been spent never go there.

     A life says which version in the safe it was built on (`kept` in state.js). While that is still the newest one, this life may follow it. When
     it isn't, and this life has moved on as well, neither replaces the other: both stay, as two lives. When the server is away the game goes on
     in this browser alone, and what happened is sent later. What the player sees of all this is in safe-view.js. */
  Object.assign(Safe, (function () {
    const LS_SAFE = 'goodstanding.safe', PAGE_KEPT = 'goodstanding.page', SOON = 2500, MOST = 12 * 1024 * 1024 - 100;
    const utf = new TextEncoder(), read = (bytes) => new TextDecoder().decode(bytes), json = (o) => JSON.stringify(o), pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
    /* how it stands. is: '' before the first look, then ok, away, out (logged out), full, or packed while only pictures don't fit any more. pics:
       pictures still to go. spare: lives in the safe that this browser has no room for. since: when it first failed to answer. seen: when it last did */
    const how = { is: '', pics: 0, spare: 0, since: 0, seen: 0 }, moving = () => how.is === 'ok' || how.is === 'packed';
    /* key and mark: what opens the safe, and which safe it is. there: what it said it held when we last looked. again: this round has to be
       followed by another */
    let key = null, mark = '', there = null, looking = false, looks = 0, going = null, began = 0, again = false, quick = 0, timer = 0, due = 0, wait = 0;
    const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const newTag = () => b64(crypto.getRandomValues(new Uint8Array(9)));
    const headOf = (gid) => (there ? there.lives.find((l) => l.id === gid) : null) || null;
    /* which build of the page this is, and where it is noted that it tried to become a newer one */
    const PAGE = (document.querySelector('meta[name="page"]') || {}).content || '', SS_NEWER = 'goodstanding.newer';

    /* ---------- sealing ---------- */
    /* The door makes the key from the passphrase and leaves it in this browser's own database, where it can be used and never read out */
    function keys(work) {
      return new Promise((ok) => {
        try {
          const rq = indexedDB.open('goodstanding.safe', 1);
          rq.onupgradeneeded = () => { rq.result.createObjectStore('keys'); }; rq.onerror = () => ok(null);
          rq.onsuccess = () => { const db = rq.result, t = db.transaction('keys', 'readwrite'), r = work(t.objectStore('keys')); t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = t.onabort = () => { db.close(); ok(null); }; };
        } catch (e) { ok(null); }
      });
    }
    /* A 1, twelve random bytes, and the rest unreadable. `what` is sealed in as well, so that one thing can't be passed off as another */
    const about = (what, iv) => ({ name: 'AES-GCM', iv: iv, additionalData: utf.encode('good standing: ' + what) });
    function joined(...parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; parts.forEach((p) => { out.set(p, at); at += p.length; }); return out; }
    async function seal(what, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); return joined([1], iv, new Uint8Array(await crypto.subtle.encrypt(about(what, iv), key, bytes))); }
    const unseal = async (what, bytes) => new Uint8Array(await crypto.subtle.decrypt(about(what, bytes.slice(1, 13)), key, bytes.slice(13)));
    const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
    const sealText = async (what, t) => seal(what, await through(utf.encode(t), new CompressionStream('gzip')));
    const unsealText = async (what, bytes) => read(await through(await unseal(what, bytes), new DecompressionStream('gzip')));

    /* ---------- asking ---------- */
    const trouble = (is) => Object.assign(new Error(is), { is: is });
    async function ask(method, at, o) {
      /* a small upload that begins as the page is put away still arrives when the page is closed */
      const q = o || {}, late = document.visibilityState === 'hidden' && !!q.body && q.body.length < 60000; let r, body;
      try { r = await fetch(at, { method: method, body: q.body, headers: q.heads, cache: 'no-store', keepalive: late, signal: AbortSignal.timeout(q.limit || 20000) }); body = new Uint8Array(await r.arrayBuffer()); } catch (e) { throw trouble('away'); }
      /* an answer without this mark comes from somebody in between: the safe itself wasn't there */
      if (r.headers.get('X-Safe') !== '1' || (r.status >= 500 && r.status !== 507)) throw trouble('away');
      if (r.status === 401) throw trouble('out');
      if (r.status === 507 || r.status === 413) throw trouble('full');
      return { status: r.status, body: body, tag: r.headers.get('X-Tag') || '', n: Number(r.headers.get('X-Version')), follows: r.headers.get('X-Follows') === '1', said: () => JSON.parse(read(body)) };
    }

    /* ---------- what this browser knows about the safe ----------
       erase: lives still to be taken out of it, each with the versions this browser knew. trying: uploads that may or may not have arrived. tags:
       what the safe calls each picture of a life, and '' for one drawn here that hasn't gone up yet. moved: lives that were given a new name, and
       what the player was told about it. owed: pictures of a life that split off which were neither here nor in the safe by then. sheet: the wants
       and settings as they last were in both. Read afresh every time, because another window can have written it since */
    let loose = null;
    function notes() {
      let n = loose; try { n = n || JSON.parse(localStorage.getItem(LS_SAFE) || 'null'); } catch (e) { /* start afresh */ }
      /* what was noted about another safe says nothing about this one */
      const same = n && (!mark || !n.mark || n.mark === mark); return Object.assign({ erase: {}, trying: {}, tags: {}, moved: {}, owed: {}, sheet: { tag: '', print: '', wants: '', from: [] } }, same ? n : null, { mark: mark || (n && n.mark) || '' });
    }
    function note(work) { const n = notes(); work(n); try { localStorage.setItem(LS_SAFE, json(n)); loose = null; } catch (e) { loose = n; } }
    const tagsOf = (n, gid) => (n.tags[gid] = n.tags[gid] || {});

    /* ---------- lives, as they are in this browser ---------- */
    /* What is in play is in `stored`, even when the browser has no room left for it. The rest is parsed once for as long as its text stays the same */
    const onPage = () => (state.phase === 'play' || keepsNothing ? stored : null), inPlay = (gid) => state.phase === 'play' && state.gid === gid, parsed = new Map();
    function lifeIn(slot, raw) { const had = parsed.get(slot); if (had && had.raw === raw) return had; const now = { raw: raw || '', s: lifeOf(raw) }; parsed.set(slot, now); return now; }
    function onDesk() { let raw = null; try { raw = localStorage.getItem(LS_KEY); } catch (e) { /* nothing kept */ } const now = lifeIn(' desk', raw); if (now.s && !now.s.gid) now.s.gid = 'g' + (now.s.savedAt || 0).toString(36); return now; }
    function local(gid) {
      const a = onPage(), had = parsed.get(' page'), desk = onDesk();
      if (a && a.gid === gid) { if (had && had.s === a) return had; const now = { raw: json(a), s: a }; parsed.set(' page', now); return now; }
      const now = desk.s && desk.s.gid === gid ? desk : lifeIn(gid, Shelf.read(gid)); return now.s ? now : null;
    }
    function localIds() { const a = onPage(), b = onDesk().s; return [...new Set([a && a.gid, b && b.gid].filter(Boolean).concat(Shelf.keys()))]; }
    /* whether another window has played on with the life in play, or has given it another name */
    const taken = (gid) => inPlay(gid) && (!!theirs() || !inPlay(gid));
    /* puts a life back where it is, changed. False when there was no room or another window has played on with it, and then what was there stays */
    function lay(s) {
      const mine = inPlay(s.gid), desk = onDesk().s, onIt = !!desk && desk.gid === s.gid, page = onPage(), raw = json(s); if (taken(s.gid)) return false;
      if (mine || (page && page.gid === s.gid)) stored = s;
      if (!mine && !onIt) return Shelf.put(s.gid, raw);
      /* on the title this is the one to go on with, even when the browser has no room left to keep it */
      if (state.phase !== 'play') stored = s;
      try { localStorage.setItem(mine ? homeOf(s.gid) : LS_KEY, raw); if (mine || state.phase !== 'play') wrote = raw; } catch (e) { return keepsNothing; }
      return true;
    }
    function stamp(gid, kept) { if (taken(gid)) return false; if (inPlay(gid)) state.kept = kept; const now = local(gid); if (!now) return false; now.s.kept = kept; return lay(now.s); }
    /* the tone and the style of a life come with it. The models, the voice and the rest go by this browser, as when a life is opened */
    function ours(settings) { const set = Object.assign({}, state.settings), of = settings || {}; OF_LIFE.forEach((k) => { set[k] = of[k]; }); return fixSettings(set); }
    const notNow = () => soon(4000);

    const baseOf = (s) => { const k = s.kept || {}; return { n: k.n | 0, tag: k.tag || '', print: k.print || '', from: Array.isArray(k.from) ? k.from : [] }; };
    /* the versions a life came from, the latest first, once it has been built on this one */
    const lineOf = (base) => [base.tag].concat(base.from).filter(Boolean).slice(0, FROM_MAX);
    const moved = (now) => !alike(printOf(now), baseOf(now.s).print), played = (now) => !samePlay(printOf(now), baseOf(now.s).print);
    /* the last reply of a life, and whether another version of it has that reply too */
    const replyOf = (e) => hash(e.id + ' ' + e.text), tipOf = (s) => { const e = s.log.filter((x) => x && x.t === 'gm').pop(); return e ? replyOf(e) : ''; }, holds = (s, tip) => !tip || s.log.some((e) => e && e.t === 'gm' && replyOf(e) === tip);

    /* what a version is called in the list of earlier moments: the scene, the place and the last line of the record. Short enough for a header */
    async function labelOf(s) { const w = s.world || {}, told = s.chronicle || []; for (let n = 160; ; n -= 40) { const l = await seal('label ' + s.gid, utf.encode(json([w.scenes | 0, str(w.spot, 48), str(told[told.length - 1], n)]))); if (l.length <= 440 || n <= 0) return b64(l); } }

    /* ---------- a round: everything here and everything there, side by side ---------- */
    async function round() {
      if (!key) { const k = await keys((s) => s.get('seal')); if (k && k.key) { key = k.key; mark = k.mark; } }
      const list = (await ask('GET', '/safe', { limit: looking ? 4000 : 10000 })).said();
      /* the login still stands, but this browser no longer has the key, or has one to another safe. The door sees to both */
      if (!key || list.mark !== mark) throw trouble('out');
      if (list.page && PAGE && list.page !== PAGE && renew(list.page)) await new Promise(() => { /* this page ends here */ });
      there = list; how.seen = Date.now();
      await sheet(); await erasing();
      const full = await lives();
      settledIn(); try { await pictures(full); } catch (e) { throw e.is === 'full' ? trouble('packed') : e; }
      if (full) throw trouble('full');
    }

    /* The page at this address has changed since this one was opened, and an app on the home screen has no button to load it again. It does so by
       itself, on the title or as somebody comes back to it. Never under their hands, in a private scene or behind the quick hide, and not again
       and again when the old one keeps coming */
    function renew(to) {
      let last = []; try { last = (sessionStorage.getItem(SS_NEWER) || '').split(' '); } catch (e) { return false; }
      const typing = [$('act')].concat([...$('title').querySelectorAll('input')]).some((n) => /text|password/.test(n.type) && n.value.trim());
      if (!(looking || state.phase === 'title') || state.phase === 'create' || state.scene || typing || !atRest() || !$('cover').hidden || (last[0] === to && Date.now() - Number(last[1]) < 600000)) return false;
      save(); sessionStorage.setItem(SS_NEWER, to + ' ' + Date.now()); location.reload(); return true;
    }

    /* An erase takes a life as far as this browser knew it. When it has been played on somewhere else since, it stays, and lives() brings it back.
       spared: those, until the player has been told */
    const spared = new Set();
    async function erasing() {
      const todo = notes().erase;
      for (const gid of Object.keys(todo)) {
        const l = headOf(gid), known = !l || todo[gid].indexOf(l.tag) >= 0;
        /* somebody was faster, so the next round looks again */
        if (known && (await ask('DELETE', '/safe/life/' + gid, { heads: { 'X-Base': l ? l.tag : '' } })).status !== 200) { again = true; continue; }
        note((n) => { delete n.erase[gid]; }); if (!known) { spared.add(gid); continue; }
        there.lives = there.lives.filter((x) => x.id !== gid); there.gone.push(gid);
      }
    }

    /* what the safe has of a life: the newest version, or an earlier one. base: the version that is here. follows: the safe knows that one as an
       earlier version of this. Null when it can't be read here, and then it stays as it is */
    async function fetchLife(gid, n, base) {
      const r = await ask('GET', '/safe/life/' + gid + (n ? '/' + n : ''), { heads: { 'X-Base': base || '' } }); if (r.status !== 200) return null;
      try {
        const raw = await unsealText('life ' + gid, r.body), s = lifeOf(raw); if (!s || s.gid !== gid) return null; hydrate(JSON.parse(raw));
        prints.delete(gid); const print = printOf({ s: s, raw: raw }); prints.delete(gid);
        return { gid: gid, raw: raw, s: s, follows: r.follows, kept: { n: r.n, tag: r.tag, print: print, from: lineOf(baseOf(s)) } };
      } catch (e) { return null; }
    }
    /* the last one is remembered, so that a life that can't be changed right now isn't fetched again and again */
    let latest = { of: '', got: null };
    async function newest(l, base) { const of = l.tag + ' ' + base; if (latest.of !== of) latest = { of: of, got: await fetchLife(l.id, 0, base) }; return latest.got; }
    const ready = (got) => { const s = JSON.parse(got.raw); s.settings = ours(s.settings); s.kept = got.kept; return s; };

    /* it never replaces anything but the version it was built on. When somebody was faster, the next round sees to that */
    async function putUp(now, on) {
      const gid = now.s.gid, base = baseOf(now.s), kept = { n: 0, tag: newTag(), print: printOf(now), from: lineOf(base) }; note((n) => { n.trying[gid] = Object.assign({ tip: tipOf(now.s), at: now.s.savedAt || 0 }, kept); });
      const body = await sealText('life ' + gid, json(Object.assign({}, now.s, { adult: false })));
      const r = await ask('PUT', '/safe/life/' + gid, { limit: 60000, body: body, heads: { 'X-Base': on, 'X-Tag': kept.tag, 'X-Names': picsOf(now.s).join(), 'X-Label': await labelOf(now.s) } });
      if (r.status !== 200) { again = true; return; }
      const l = headOf(gid); kept.n = r.said().n; if (l) { l.n = kept.n; l.tag = kept.tag; } else there.lives.push({ id: gid, n: kept.n, tag: kept.tag, pics: {} });
      if (stamp(gid, kept)) note((n) => { delete n.trying[gid]; });
    }

    async function lives() {
      let full = false; how.spare = 0;
      for (const gid of localIds()) { try { await compare(gid); } catch (e) { if (e.is !== 'full') throw e; full = true; } }
      const here = localIds(), erase = notes().erase;
      for (const l of there.lives.filter((x) => here.indexOf(x.id) < 0 && !erase[x.id])) {
        const room = Shelf.keys().length < LIFE_CAP || deskEmpty(), got = room && !crowded.has(l.tag) && await fetchLife(l.id);
        if (room && !local(l.id) && !(got && setDown(got))) crowded.add(l.tag);
        if (!local(l.id)) how.spare++; else if (spared.delete(l.id)) lifeNote = str(got.s.pc.name, 40) + '’s life had gone further on another device before you erased it here, so it’s back.';
      }
      return full;
    }
    /* one life that is here, against what the safe has of it */
    async function compare(gid) {
      /* what another window of this browser has made of it comes first */
      if (inPlay(gid) && theirs() && !follow()) { notNow(); return; }
      const l = headOf(gid), tried = notes().trying[gid]; let now = local(gid); if (!now) return;
      /* whether what is here is just what was sent last, without word yet of its arrival */
      const sent = !!tried && samePlay(printOf(now), tried.print);
      /* what was here has gone on under another name and is in the safe as that. Only the old name is left, see unkept in split() */
      const renamed = () => nowCalled(gid).some((m) => { const x = local(m.to); return !!x && !!headOf(m.to) && !moved(x) && knows(x.s, now.s); });
      if (there.gone.indexOf(gid) >= 0) { if (played(now) && !renamed()) await split(gid, null); else letGo(gid); return; }
      /* an upload whose answer got lost did arrive, and what is here is that, or goes on from it */
      if (l && tried && tried.tag === l.tag && (sent || (holds(now.s, tried.tip) && (now.s.savedAt || 0) >= tried.at))) {
        if (stamp(gid, { n: l.n, tag: tried.tag, print: tried.print, from: tried.from })) note((n) => { delete n.trying[gid]; }); now = local(gid); if (!now) { again = true; return; }
      }
      const base = baseOf(now.s);
      if (!l) { await putUp(now, ''); return; }
      if (l.tag === base.tag) { if (moved(now)) await putUp(now, l.tag); return; }
      /* the safe has gone back to an earlier day, from a copy of its disk, and this life was built on what it has now */
      if (base.from.indexOf(l.tag) >= 0) { await putUp(now, l.tag); return; }
      const got = await newest(l, base.tag); if (!got) return;
      /* nobody has played on here, and the one in the safe goes on from this one or tells the same */
      const after = got.kept.from, follows = (!played(now) && (after.indexOf(base.tag) >= 0 || got.follows)) || (sent && after.indexOf(tried.tag) >= 0) || samePlay(printOf(now), got.kept.print) || ahead(got.s, now.s);
      /* a full browser sent its last moves and couldn't keep them itself, so what lies here is from before */
      const before = !!tried && lineOf(tried).indexOf(l.tag) >= 0 && (now.s.savedAt || 0) < (got.s.savedAt || 0) && holds(got.s, tipOf(now.s));
      if (alike(printOf(now), got.kept.print)) stamp(gid, got.kept); else if (follows || before) await catchUp(got, l.pics, now.raw);
      else if (samePlay(got.kept.print, base.print) || ahead(now.s, got.s)) await goOver(got, l.pics, now.raw);
      else if (renamed()) await catchUp(got, l.pics, now.raw); else await split(gid, got);
    }

    /* versions that didn't fit in this browser, so that they aren't fetched over and over */
    const crowded = new Set();
    function deskEmpty() { try { return state.phase !== 'play' && localStorage.getItem(LS_KEY) === null; } catch (e) { return false; } }
    /* a life this browser doesn't have yet. The first one waits to be continued, the others go on the shelf */
    function setDown(got) {
      const s = ready(got); if (!deskEmpty()) return Shelf.keys().length < LIFE_CAP && Shelf.put(s.gid, json(s));
      try { localStorage.setItem(LS_KEY, json(s)); localStorage.setItem(LS_NOW, s.gid); } catch (e) { return false; }
      reread(); return true;
    }
    /* A newer version takes the place of one that nobody has played since. A picture that was finished here meanwhile comes along, and goes up in
       the next round. was: the text that was compared with it */
    async function catchUp(got, pics, was) {
      const gid = got.gid, held = () => inPlay(gid) && !atRest(); if (held()) { notNow(); return; }
      await tidy(gid, pics); const now = local(gid), s = ready(got); if (!now || now.raw !== was || held() || taken(gid)) { again = true; return; }
      const tags = notes().tags[gid] || {}; if (bring(now.s, s, (name) => tags[name] === '').length) again = true;
      if (!inPlay(gid)) { lay(s); return; }
      const next = hydrate(JSON.parse(json(s))); lay(s); goOnFrom(next, 'You went on with this life on another device. Here it has caught up.');
    }
    /* Played on here, while over there only a picture was finished, or nothing new at all. What there is comes along, and what is here goes on from
       there */
    async function goOver(got, pics, was) {
      const gid = got.gid, held = () => inPlay(gid) && !atRest(); if (held()) { notNow(); return; }
      await tidy(gid, pics); const now = local(gid); again = true; if (!now || now.raw !== was || held() || taken(gid)) return;
      const had = new Set(picsOf(now.s)); bring(got.s, now.s, (name) => !had.has(name)); if (inPlay(gid)) pinUp(got.s); stamp(gid, got.kept);
    }
    /* Two ways on from the same moment. The one in the safe keeps its name, the one here gets a new one and goes up as a life of its own.
       got: what the safe has, or null when the life was erased on another device after it had moved on here */
    async function split(gid, got) {
      const was = local(gid); if (!was) { again = true; return; } if (inPlay(gid) && !atRest()) { notNow(); return; }
      const to = newGid(), l = got && headOf(gid), name = str(was.s.pc.name, 40), before = notes().moved[gid];
      const why = got ? 'You went on with ' + name + '’s life on two devices at once, so now there are two of it. Nothing is lost.' : name + '’s life was erased on another device after it had moved on here, so here it stays.';
      branched(gid, to); await Pics.copy(gid, to, () => true);
      /* Said before it is done. Another window may have this life in play, and that is where it finds the new name, see rejoin() in lives.js */
      note((n) => { n.moved[gid] = { to: to, why: why }; Object.keys(n.moved).slice(0, -20).forEach((k) => { delete n.moved[k]; }); });
      const undo = rename(gid, to), none = () => { note((n) => { delete n.tags[to]; delete n.owed[to]; n.moved[gid] = before; }); Pics.forget(to); notNow(); };
      if (!undo) { none(); return; }
      /* That window can also have written at the very same instant, and then something lies under the old name again. When it goes on from this one,
         the life has no new name after all, and the next round begins from there. Until then nothing is cleared away. unkept: this browser has no
         room to write the new name down, so only the page has it, and what lies there is from before */
      await pause(100); const unkept = inPlay(to) && !localOK, since = unkept ? null : local(gid);
      if (since && (knows(since.s, was.s) || samePlay(printOf(since), printOf(was)))) { undo(); none(); return; }
      lifeNote = why; again = true;
      if (!since) {
        /* What is left under the old name belongs to the other one. A picture both still share needn't be fetched again, and one they share that is
           still waiting here goes up for that one too. The rest is cleared away */
        const tags = notes().tags[gid] || {}, both = got ? sharedBy(got.s, was.s) : () => false, same = {}, all = await Pics.names(gid), has = await Pics.names(to);
        Object.keys(tags).forEach((k) => { if (l && (tags[k] ? tags[k] === l.pics[k] : !l.pics[k] && both(k))) same[k] = tags[k]; });
        await Pics.copy(gid, to, (k) => has.indexOf(k) < 0); note((n) => { n.tags[gid] = same; delete n.trying[gid]; });
        for (const k of all) if (!(k in same)) await Pics.del(gid + ':' + k);
        if (got && !unkept && !setDown(got)) crowded.add(got.kept.tag);
      }
      if (inPlay(to)) renderNoted();
    }
    /* Gives a life here a new name. Returns what takes that back again, or null when it can't be done now. First the old one goes, then the new one
       is written, so that a full browser has the room. The text is in hand all the while */
    function rename(gid, to) {
      const now = local(gid), fresh = newState().kept, desk = onDesk().s, onIt = !!desk && desk.gid === gid; if (!now) return null;
      const point = (a, b) => { try { if (localStorage.getItem(LS_NOW) === a) localStorage.setItem(LS_NOW, b); } catch (e) { /* nothing kept */ } };
      const undo = () => {
        const raw = Shelf.read(gid), d = onDesk().s; Shelf.drop(to); point(to, gid);
        if (raw && d && d.gid === to) { try { localStorage.setItem(LS_KEY, raw); Shelf.drop(gid); } catch (e) { /* then it waits on the shelf */ } }
        if (state.phase !== 'play') reread();
      };
      if (inPlay(gid)) {
        if (!atRest() || taken(gid)) return null;
        const page = { gid: gid, kept: state.kept, split: state.split }, had = [wrote, stood, stored];
        makeRoom(state); Shelf.drop(gid); point(gid, to); goBy(to); save();
        return () => { undo(); if (inPlay(to)) { Object.assign(state, page); [wrote, stood, stored] = had; } };
      }
      const s = JSON.parse(now.raw); s.gid = to; s.kept = fresh; s.split = Math.max(1, (s.world || {}).scenes | 0);
      if (onIt) { makeRoom(desk); Shelf.drop(gid); try { localStorage.setItem(LS_KEY, json(s)); } catch (e) { return null; } point(gid, to); if (state.phase !== 'play') stored = s; return undo; }
      Shelf.drop(gid); if (Shelf.put(to, json(s))) return undo;
      Shelf.put(gid, now.raw); return null;
    }
    /* erased on another device, and nobody has played it here since */
    function letGo(gid) {
      const now = local(gid), playing = inPlay(gid), desk = onDesk().s; if (!now) return; const name = str(now.s.pc.name, 40); if (playing && !atRest()) { notNow(); return; }
      if (desk && desk.gid === gid) { try { localStorage.removeItem(LS_KEY); } catch (e) { /* nothing kept */ } }
      Shelf.drop(gid); Pics.forget(gid); crowded.clear(); note((n) => { delete n.tags[gid]; delete n.trying[gid]; delete n.owed[gid]; });
      if (playing) { clearDesk(); state = Object.assign(newState(), { adult: state.adult, settings: state.settings }); show('title'); }
      if (state.phase !== 'play') reread();
      lifeNote = 'You erased ' + name + '’s life on another device, so it’s gone here too.'; if (!playing) return;
      render(); const why = $('shelfTitle').querySelector('[role="alert"]'); if (why) why.scrollIntoView({ block: 'center' });
    }

    /* ---------- pictures ---------- */
    /* how often each has been drawn here, to notice one that is drawn again while it goes up or comes down */
    const strokes = new Map();
    /* pictures that were drawn again on another device make room for the new ones, which are fetched when they are shown */
    async function tidy(gid, pics) {
      const tags = notes().tags[gid] || {};
      for (const name of await Pics.names(gid)) if (pics[name] && tags[name] !== '' && tags[name] !== pics[name]) { await Pics.del(gid + ':' + name); note((n) => { tagsOf(n, gid)[name] = pics[name]; }); }
    }
    async function pictures(full) {
      const jobs = [];
      for (const gid of localIds()) {
        const l = headOf(gid), now = l && local(gid); if (!now) continue;
        await tidy(gid, l.pics); const n = notes(), have = new Set(await Pics.names(gid)), tags = n.tags[gid] || {}, owed = n.owed[gid], older = owed && headOf(owed.from);
        picsOf(now.s).forEach((name) => { const own = older && !(name in tags) && !have.has(name) && owed.names.indexOf(name) >= 0 ? older.pics[name] : tags[name]; if ((l.pics[name] && own !== '') || (!own && !have.has(name))) return; jobs.push({ gid: gid, name: name, own: own, have: have.has(name) }); });
      }
      how.pics = jobs.length; if (full) return;
      /* one at a time, the life in play first. A new save goes before them */
      for (const j of jobs) { if (again || timer) return; Safe.show(); await carry(j); how.pics--; }
    }
    async function carry(j) {
      const at = '/safe/pic/' + j.gid + '/' + encodeURIComponent(j.name), id = j.gid + ':' + j.name, drawn = strokes.get(id);
      const done = (tag) => { const l = headOf(j.gid); if (l) l.pics[j.name] = tag; if (strokes.get(id) === drawn) note((n) => { tagsOf(n, j.gid)[j.name] = tag; }); };
      /* one that is in the safe already, for the life this one split off from, only needs its name put on it */
      if (j.own) { const r = await ask('PUT', at, { heads: { 'X-Tag': j.own } }); if (r.status === 200 && !r.said().new) { done(j.own); return; } }
      const blob = j.have && await Pics.get(id); if (!blob || blob.size > MOST) return;
      const tag = newTag(), r = await ask('PUT', at, { limit: 180000, heads: { 'X-Tag': tag }, body: await seal('picture ' + tag, joined(utf.encode(blob.type + '\n'), new Uint8Array(await blob.arrayBuffer()))) });
      if (r.status === 200) done(tag);
    }
    /* One that is shown and isn't here: the safe may have it. Three at a time, the one asked for last first, because that is the one being looked at */
    const asked = new Map(), line = []; let fetching = 0, gaps = false, tries = 0;
    async function find(id) {
      const at = id.indexOf(':'), gid = id.slice(0, at), name = id.slice(at + 1), known = () => !!(headOf(gid) || { pics: {} }).pics[name]; if (name.indexOf(':c:') > 0) return null;
      for (let i = 0; i < 40 && !known() && going; i++) await pause(200);
      if (!known()) { gaps = true; return null; }
      if (!asked.has(id)) { asked.set(id, new Promise((ok) => line.push({ gid: gid, name: name, id: id, ok: ok }))); pump(); }
      return asked.get(id);
    }
    function pump() {
      while (fetching < 3 && line.length) {
        const j = line.pop(); fetching++;
        load(j).catch(() => { gaps = true; return null; }).then((blob) => { fetching--; asked.delete(j.id); j.ok(blob); pump(); });
      }
    }
    async function load(j) {
      const drawn = strokes.get(j.id), r = await ask('GET', '/safe/pic/' + j.gid + '/' + encodeURIComponent(j.name), { limit: 60000 }); if (r.status !== 200) return null;
      const bytes = await unseal('picture ' + r.tag, r.body), cut = bytes.indexOf(10), type = read(bytes.slice(0, cut)), blob = new Blob([bytes.slice(cut + 1)], { type: /^image\/(webp|png|jpeg|avif)$/.test(type) ? type : 'image/webp' });
      if (strokes.get(j.id) !== drawn) return Pics.get(j.id);
      await Pics.put(j.id, blob, true); note((n) => { tagsOf(n, j.gid)[j.name] = r.tag; }); return blob;
    }
    /* pictures that weren't here when the page was drawn, and may be by now. Only their own frames are drawn again, so nothing jumps */
    function fillGaps() {
      if (state.phase !== 'play' || !state.pc) return;
      logEl.querySelectorAll('.plate .still').forEach((n) => { const fig = n.closest('.plate'), e = state.log.find((x) => x.t === 'gm' && String(x.id) === fig.dataset.id); if (e) fillPicture(fig, e); });
      if ($('lgMug').querySelector('.still')) renderMug(); if ($('view-people').querySelector('.still')) renderPeople();
    }

    /* ---------- the wants, the limits and the settings ----------
       The wants follow to every device. Settings only fill a browser that has none of its own, and never turn a voice on there. Like a life, the
       sheet says which versions it came from. A safe that has gone back to an earlier day gets the limits set since then again, and never takes
       them away */
    const settingsHere = () => { try { return JSON.parse(localStorage.getItem(LS_SET) || 'null'); } catch (e) { return null; } };
    const sheetNow = () => ({ wants: wants, settings: settingsHere() }), inStep = (tag, from) => ({ tag: tag, print: hash(json(sheetNow())), wants: hash(json(wants)), from: [...new Set(from)].filter((t) => t && t !== tag).slice(0, FROM_MAX) });
    async function sheet() {
      followWants(); if ($('wantsSheet').open) return;
      const up = there.sheet, had = notes().sheet, now = inStep(up.tag, []); let line = [had.tag].concat(had.from);
      if (up.tag === had.tag && (now.print === had.print || !(up.tag || wants.set || settingsHere()))) return;
      if (up.tag !== had.tag && had.from.indexOf(up.tag) < 0) {
        const r = await ask('GET', '/safe/sheet'); let o = null; try { o = JSON.parse(await unsealText('sheet', r.body)); } catch (e) { /* there is none, or it can't be read. Ours takes its place */ }
        followWants(); if ($('wantsSheet').open) return;
        if (o) {
          const from = Array.isArray(o.from) ? o.from.filter((t) => typeof t === 'string') : [], apiece = had.tag && from.indexOf(had.tag) < 0; line = [up.tag].concat(from, line);
          const theirs = fixWants(o.wants), both = wants.set && (apiece || inStep('', []).wants !== had.wants) && json(theirs) !== json(wants);
          if (!settingsHere() && o.settings && state.phase !== 'play') { state.settings = fixSettings(Object.assign({}, o.settings, { read: false })); try { localStorage.setItem(LS_SET, json(state.settings)); } catch (e) { /* not kept */ } renderSettings(); }
          /* changed in two places: what this browser says stands, with the limits of both */
          if (both) {
            const own = [wants.neverOwn, theirs.neverOwn].join(',').split(/[,;\n]+/).map((t) => t.trim()).filter((t, i, all) => t && all.findIndex((x) => low(x) === low(t)) === i); while (own.join(', ').length > 400) own.pop();
            wants = fixWants(Object.assign({}, wants, { never: wants.never.concat(theirs.never), neverOwn: own.join(', ') }));
          } else wants = theirs;
          keepWants(); renderWantsLine(); if (!both) { note((n) => { n.sheet = inStep(up.tag, line); }); return; }
        }
      }
      const tag = newTag(), sent = inStep(tag, line), r = await ask('PUT', '/safe/sheet', { body: await sealText('sheet', json(Object.assign(sheetNow(), { from: sent.from }))), heads: { 'X-Base': up.tag, 'X-Tag': tag } });
      if (r.status === 200) { there.sheet = { tag: tag }; note((n) => { n.sheet = sent; }); } else again = true;
    }

    /* ---------- when a round is due ---------- */
    /* one at a time, in whichever window comes first */
    const alone = (work) => (navigator.locks ? navigator.locks.request('goodstanding.safe', { ifAvailable: true }, async (lock) => { if (lock) await work(); else notNow(); return !!lock; }) : work().then(() => true));
    function go() {
      if (going) { again = true; return going; }
      clearTimeout(timer); timer = 0; again = false; began = Date.now();
      going = alone(round).then((mine) => { if (mine) how.is = 'ok'; }, (e) => { how.is = e.is || 'away'; if (!e.is) console.error('The safe: ' + e.message); }).then(() => {
        const fine = moving() || how.is === 'full'; going = null; settledIn();
        how.since = fine ? 0 : how.since || Date.now(); wait = fine ? 0 : Math.min(wait * 2 || 15000, 300000); quick = again ? quick + 1 : 0;
        /* a picture that isn't in the safe yet may still be on its way there from another device */
        if (gaps && fine) { gaps = false; if (tries++ < 8) { fillGaps(); soon(15000); } } else tries = 0;
        if (again) soon(Math.min(500 * 2 ** quick, 300000)); else if (wait && how.is !== 'out') soon(wait);
        tell();
      });
      return going;
    }
    function soon(ms) { const at = Date.now() + ms; if (timer && due <= at) return; clearTimeout(timer); due = at; timer = setTimeout(tick, ms); }
    /* never in the middle of a reply, unless the page is being put away */
    function tick() { timer = 0; if (busy && document.visibilityState === 'visible') soon(800); else go(); }
    function tell() {
      if (state.phase === 'title') renderTitle(); if (state.phase !== 'play') return;
      if (tab === 'more') renderLives(); renderSaveNote();
    }
    /* The first look holds the title back for a moment, so that nobody goes on from an old version. So does the first one after a long absence, in
       the middle of the story. Never in a private scene: there Cut away has to work at once */
    function lookFirst(ms) {
      if (navigator.onLine === false) return;
      const turn = ++looks; looking = true; $('play').inert = true; setTimeout(() => { if (turn === looks) settledIn(); }, ms); if (state.phase === 'title') renderTitle();
    }
    function settledIn() { if (!looking) return; looking = false; $('play').inert = false; if (state.phase === 'title') renderTitle(); else Safe.show(); }
    function back(e) {
      if (document.visibilityState !== 'visible') { if (timer && moving()) go(); return; }
      const gone = Date.now() - how.seen; if ((gone < 20000 && moving()) || (going && Date.now() - began < 20000)) return;
      if (e.type === 'visibilitychange' && gone > 60000 && !busy && !state.scene) lookFirst(2500);
      go();
    }
    function start() {
      Safe.on = true; lookFirst(6000); go();
      document.addEventListener('visibilitychange', back); window.addEventListener('focus', back); window.addEventListener('online', back);
      /* somebody logged out in another window and had everything removed. Then nothing may stay in this one either, or be written again from here */
      window.addEventListener('storage', (e) => { if (e.key === LS_SAFE && e.newValue === null) { state = newState(); stored = null; location.replace('/door'); } });
      if (navigator.serviceWorker) navigator.serviceWorker.register('/sw.js').catch(() => { /* then it opens only with a connection */ });
    }

    /* ---------- what the rest of the page tells it ---------- */
    function kept() { soon(SOON); setTimeout(() => Safe.show(), 0); }
    /* told just before the life goes, while it still says which versions it came from. An upload may be on its way as well */
    function erased(gid) {
      const now = local(gid), sent = notes().trying[gid], known = (sent ? [sent.tag] : []).concat(now ? lineOf(baseOf(now.s)) : []);
      crowded.clear(); note((n) => { n.erase[gid] = known; delete n.tags[gid]; delete n.trying[gid]; delete n.owed[gid]; }); soon(300);
    }
    function drew(id) { const at = id.indexOf(':'), name = id.slice(at + 1); if (name.indexOf(':c:') > 0) return; strokes.set(id, (strokes.get(id) || 0) + 1); note((n) => { tagsOf(n, id.slice(0, at))[name] = ''; }); soon(SOON); }
    /* the names a life has been given since, the first one first */
    function nowCalled(gid) { const all = notes().moved, out = []; for (let m = all[gid]; m && out.length < 9; m = all[m.to]) out.push(m); return out; }
    /* A life that splits off shows the same pictures as the one it came from. One that is still on its way from another device will only be known
       under the old name, so that is remembered */
    function branched(from, to) {
      const l = headOf(from), now = local(from);
      note((n) => {
        const tags = n.tags[to] = Object.assign({}, l && l.pics, n.tags[from]), names = now ? picsOf(now.s).filter((k) => !(k in tags)) : [];
        if (names.length) n.owed[to] = { from: from, names: names }; Object.keys(n.owed).slice(0, -20).forEach((k) => { delete n.owed[k]; });
      });
    }

    /* ---------- what the player asks for ---------- */
    async function moments(gid) {
      const out = [];
      for (const v of (await ask('GET', '/safe/life/' + gid + '/versions')).said()) { let l = []; try { l = JSON.parse(read(await unseal('label ' + gid, unb64(v.label)))); } catch (e) { /* only the time, then */ } out.push({ n: v.n, at: v.at, scene: l[0] | 0, spot: str(l[1], 60), last: str(l[2], 160) }); }
      return out;
    }
    /* An earlier moment opens as a second life beside the others. Says what went wrong, or ''. Everything that takes a while comes first: what is
       played meanwhile has to be in the life that is put aside */
    async function goBack(gid, n) {
      const got = await fetchLife(gid, n); if (!got) return CLOSED;
      const next = hydrate(ready(got)), has = new Set(picsOf(next)), to = newGid(); next.gid = to; next.kept = newState().kept; next.split = Math.max(1, next.world.scenes);
      branched(gid, to); await Pics.copy(gid, to, (k) => has.has(k)); await settled();
      if (!shelve()) { note((x) => { delete x.tags[to]; }); Pics.forget(to); return noRoom(); }
      enter(next); save(); lifeNote = 'This is an earlier moment, opened as a second life. The one you came from waits under More.'; renderNoted(); return '';
    }
    /* what is here and not in the safe yet: how many lives have moved on, how many pictures, and whether the wants or the settings have changed */
    function waiting() {
      const lives = localIds().filter((gid) => { const now = local(gid); return now && moved(now); }).length, sheet = (wants.set || !!settingsHere()) && inStep('', []).print !== notes().sheet.print;
      return { lives: lives, pics: how.pics, sheet: sheet, all: lives + how.pics + (sheet ? 1 : 0) };
    }
    /* Ends the login and takes the key away. empty: the lives go from this browser too, which only happens once all of them are in the safe */
    async function leave(empty) {
      if (empty) {
        for (let i = 0; i < 9; i++) { await go(); if (how.is !== 'ok' || !(again || timer || waiting().all)) break; await pause(300); }
        if (how.is !== 'ok' || waiting().all) throw trouble(how.is === 'away' ? 'away' : 'unsent');
      }
      try { await ask('DELETE', '/door'); } catch (e) { if (e.is !== 'out') throw e; }
      /* nothing goes up any more from here */
      clearTimeout(timer); going = new Promise(() => { /* never */ }); await keys((s) => s.delete('seal'));
      try { await caches.delete(PAGE_KEPT); const w = await navigator.serviceWorker.getRegistration(); if (w) await w.unregister(); } catch (e) { /* there was no copy of the page */ }
      if (empty) {
        /* by name, and only what this build wrote. What the first starter left, or a life that can't be read, stays */
        const gone = [LS_NOW, LS_SET, LS_WANTS, LS_VKEY, LS_SPEND, LS_ADULT, LS_SAFE].concat(onDesk().s ? [LS_KEY] : [], Shelf.keys().filter((gid) => local(gid)).map((gid) => LS_LIFE + gid));
        state = newState(); stored = null; gone.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* nothing kept */ } });
        /* asking for the names waits until the pictures are gone */
        await Pics.clear(); await Pics.names('g');
      }
      location.replace('/door');
    }
    const others = async () => (await ask('DELETE', '/door/others')).said().gone;

    return { start: start, looking: () => looking, kept: kept, erased: erased, drew: drew, branched: branched, nowCalled: nowCalled, find: find, how: how, waiting: waiting, moments: moments, goBack: goBack, leave: leave, others: others, go: go };
  })());
