  /* ---------- several lives ----------
     The life in play is saved where it always was, under LS_KEY. The others wait on the shelf, each under a key of its own, and their pictures
     stay with them. Nothing is ever replaced: a new life, an opened one or a loaded file puts the life in play on the shelf first. When that
     can't be done it says so, before anything has changed. */
  const LS_LIFE = 'goodstanding.life.v2.', LS_NOW = 'goodstanding.now', LIFE_CAP = 8, OF_LIFE = ['tone', 'style', 'styleText'];
  const CLOSED = 'This life can\u2019t be read, so it stays closed. Nothing has changed.';
  const newGid = () => newId('g');
  /* a life lived in this house, and not in the city the starter still played */
  const isLife = (s) => !!s && s.v === 2 && s.game === GAME && !!s.pc && Array.isArray(s.log);
  const lifeOf = (raw) => { try { const s = JSON.parse(raw); return isLife(s) ? s : null; } catch (e) { return null; } };
  /* why a file stays closed. A life from another game says so, because it looks like a save and would otherwise seem broken */
  function whyNot(raw) {
    let s = null; try { s = JSON.parse(raw); } catch (e) { /* not even that */ }
    return 'That file isn’t a Good Standing save.' + (s && s.pc && s.game !== GAME ? ' It’s a life from another game, set in another city, so it can’t move into the house. Nothing has changed.' : '');
  }
  /* how many lives the starter left in this browser. They can't be opened here, and they are never touched */
  function olderLives() { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k === 'goodstanding.save.v1' || (k.indexOf('goodstanding.life.') === 0 && k.indexOf(LS_LIFE) !== 0)) n++; } } catch (e) { /* nothing kept */ } return n; }
  const Shelf = (function () {
    /* a browser that keeps nothing at all has them until the page is closed. One that is only full says no instead */
    const loose = new Map();
    function keys() {
      const out = [...loose.keys()];
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf(LS_LIFE) === 0) out.push(k.slice(LS_LIFE.length)); } } catch (e) { /* nothing kept */ }
      return out;
    }
    function read(gid) { if (loose.has(gid)) return loose.get(gid); try { return localStorage.getItem(LS_LIFE + gid); } catch (e) { return null; } }
    function put(gid, raw) { if (keepsNothing) { loose.set(gid, raw); return true; } try { localStorage.setItem(LS_LIFE + gid, raw); return true; } catch (e) { return false; } }
    function drop(gid) { loose.delete(gid); try { localStorage.removeItem(LS_LIFE + gid); } catch (e) { /* nothing kept */ } }
    return { keys: keys, read: read, put: put, drop: drop };
  })();
  /* Another window may have opened another life since. Then this one is saved on the shelf, never on top of that one */
  function homeOf(gid) { let now = ''; try { now = localStorage.getItem(LS_NOW) || ''; } catch (e) { /* nothing kept */ } return now && now !== gid ? LS_LIFE + gid : LS_KEY; }
  function takeOver() { makeRoom(state); try { localStorage.setItem(LS_NOW, state.gid); } catch (e) { /* nothing kept */ } Shelf.drop(state.gid); wrote = textAt(homeOf(state.gid)); stood = snap(); remindAt = state.world.scenes + 3; filed = ''; }

  /* ---------- the same life in another window ----------
     A tab and the app on the home screen share everything this browser keeps, and both can have the same life open. wrote: that life as this window
     last put it there or found it, and stood: what the page itself had in hand then. When something else stands in its place, the other window has
     been at it since. This one follows as soon as it is looked at. When both have gone on, neither replaces the other: both stay, as two lives.
     Two devices with one safe go by the same rules, see safe.js */
  let wrote = '', stood = null;
  /* Two windows can write at the very same instant, and then neither has seen the other. That is why each counts in the life itself how often it
     went on with it, and never uses a number twice. A version that doesn't know the last time of this window can't have gone on from there,
     however new it is */
  const WINDOW = 'w' + Math.random().toString(36).slice(2, 10), blind = (s) => ((s.hands || {})[WINDOW] | 0) < (state.hands[WINDOW] | 0);
  let times = 0;
  function count() {
    times = Math.max(times, state.hands[WINDOW] | 0) + 1; delete state.hands[WINDOW]; state.hands[WINDOW] = times;
    Object.keys(state.hands).slice(0, -HANDS_MAX).forEach((k) => { delete state.hands[k]; });
  }
  /* whether one version of a life knows everything that was played in another, and whether it has gone on from there */
  const knows = (s, old) => { const a = s.hands || {}, b = Object.entries(old.hands || {}); return b.length > 0 && b.every(([w, n]) => (a[w] | 0) >= n); }, ahead = (s, old) => knows(s, old) && !knows(old, s);
  /* the life that waits on the title is the one this browser has now */
  function reread() { stored = loadLocal(); wrote = textAt(LS_KEY); }

  /* What a life comes to, without what changes by itself: when it was saved, this browser's settings, what it was built on. Three prints: of the
     text as it is, and as this page reads it. Opening a life writes it anew, and another build reads it anew. If either print is still the
     same, nothing has changed. The third leaves out what comes by itself after the last move as well: a picture that took its time, a portrait,
     the next bit of the summary. If that one is the same, nobody has played it */
  const prints = new Map();
  function hash(t) { let a = 0x9e3779b9, b = 0x85ebca6b; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; } return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36); }
  function gist(s) { const o = Object.assign({}, s), of = fixSettings(Object.assign({}, s.settings)); ['savedAt', 'adult', 'phase', 'kept', 'hands'].forEach((k) => delete o[k]); o.settings = OF_LIFE.map((k) => of[k]); return hash(JSON.stringify(o)); }
  function playedIn(s) {
    const o = Object.assign({}, s, { faces: null, pc: Object.assign({}, s.pc, { portrait: 0 }) }); if (!(s.tale && s.tale.own)) o.tale = null;
    o.log = s.log.map((e) => (e && e.t === 'gm' ? Object.assign({}, e, { img: 0, shape: '', by: '' }) : e)); return gist(o);
  }
  /* now: a life as text and as an object, { raw, s } */
  function printOf(now) {
    const had = prints.get(now.s.gid); if (had && had.raw === now.raw) return had.print;
    const own = gist(now.s); let print = own + '.x' + own + '.x' + own; try { const s = hydrate(JSON.parse(now.raw)); print = own + '.' + gist(s) + '.' + playedIn(s); } catch (e) { /* it can't be read here, and then only the text itself counts */ }
    prints.set(now.s.gid, { raw: now.raw, print: print }); return print;
  }
  const alike = (a, b) => { const x = a.split('.'), y = b.split('.'); return !!a && !!b && (x[0] === y[0] || x[1] === y[1]); };
  const samePlay = (a, b) => alike(a, b) || (!!a && !!a.split('.')[2] && a.split('.')[2] === b.split('.')[2]);

  /* what lies under a name, as { raw, s }, or null */
  function lying(gid) { const raw = textAt(homeOf(gid)), s = raw ? lifeOf(raw) : null; return s && s.gid === gid ? { raw: raw, s: s } : null; }
  /* Another window may have given this life a new name meanwhile, because another device had gone on with it as well or had erased it, see split()
     in safe.js. Then the page goes on under that one. old: what lies under the old name now. Returns what lies under the name the page goes by */
  function rejoin(old) {
    const from = state.gid, was = lifeOf(wrote), later = was ? Safe.nowCalled(from) : [];
    for (const m of later) {
      const it = lying(m.to); if (!it) continue;
      const name = { gid: m.to, split: it.s.split, kept: it.s.kept || newState().kept }, as = (x) => Object.assign({}, x, name), mine = as(was), raw = JSON.stringify(mine);
      /* it has to be what was here, or from just before that, or to go on from it while what lies under the old name doesn't */
      if (!samePlay(printOf(it), printOf({ raw: raw, s: mine })) && !ahead(mine, it.s) && !(knows(it.s, mine) && !(old && knows(old.s, mine)))) continue;
      const drawn = picsOf(state).filter(newIn(state, stood || state)); if (drawn.length) Pics.copy(from, m.to, (k) => drawn.indexOf(k) >= 0);
      Object.assign(state, name); wrote = raw; lifeNote = m.why; if (stood) stood = as(stood); if (stored && stored.gid === from) stored = as(stored);
      return it;
    }
    return old;
  }
  /* What another window has played in the life in play, or null. The life may go by another name afterwards */
  function theirs() {
    if (textAt(homeOf(state.gid)) === wrote) return null;
    const it = rejoin(lying(state.gid)), raw = it && it.raw, s = it && it.s; if (!it || raw === wrote) return null;
    const was = lifeOf(wrote), mine = !!was && was.gid === s.gid, idle = mine && samePlay(printOf({ raw: raw, s: s }), printOf({ raw: wrote, s: was }));
    if (!idle && !(mine && ahead(state, s))) return s;
    /* what is here already goes on from what lies there: both wrote at the same instant, and the older one came to stand. So it is written again */
    takeIn(s, was); wrote = raw; if (!idle) setTimeout(save, 0); return null;
  }
  /* Nobody has played over there. It was only opened, or put into the safe from there, or a picture was finished or the summary went on. All that
     comes along, on the page and in what counts as kept here. Otherwise two windows would take turns in putting back what each has.
     was: what lay there before */
  function takeIn(s, was) {
    const fresh = newIn(s, was), kept = s.kept || newState().kept, told = JSON.stringify(s.tale) !== JSON.stringify(was.tale) && s.tale; let came = [];
    new Set([stored, stood, state]).forEach((x) => {
      if (!x || x.gid !== s.gid) return;
      const all = bring(s, x, fresh); x.kept = kept; if (x === state) came = all;
      if (told && !(x.tale && x.tale.n > told.n)) x.tale = Object.assign({}, told);
    });
    came.forEach(refreshPicture); if (told) renderTale();
  }
  /* whether somebody has played on in this window since then */
  const wentOn = () => !stood || playedIn(snap()) !== playedIn(stood);
  /* whether the life in play can be put aside or changed under the player's hands right now */
  const atRest = () => !busy && !redoing && !picJob && !picQueue.length && !editing && !pairOpen() && !$('wantsSheet').open;
  /* What the other window has played comes first. Nothing is lost by that: every move made here was kept at once, and the other one went on from
     there. Where that isn't so, both stay: a full browser may not have kept it, or both wrote at the same instant. False when it can't be done
     right now */
  function follow() {
    followWants();
    if (state.phase !== 'play') { if (textAt(LS_KEY) !== wrote) { reread(); if (state.phase === 'title') renderTitle(); } return true; }
    const from = state.gid, s = theirs(); let next = null; if (!s) { if (state.gid !== from) renderNoted(); return true; }
    if (blind(s) || (!localOK && wentOn())) { save(); if (atRest()) renderNoted(); return true; }
    if (!atRest()) return false;
    try { next = hydrate(JSON.parse(JSON.stringify(s))); } catch (e) { return false; }
    const more = bring(state, next, newIn(state, stood || state)).length > 0;
    stored = s; wrote = textAt(homeOf(s.gid)); goOnFrom(next, 'You went on with this life in another window. Here it has caught up.'); if (more) save(); return true;
  }
  /* A window in the background follows once it is looked at. But a move made here that another one has just written over is nowhere else any more,
     and this window can be closed at any moment. That can't wait */
  function holdOn() { const s = state.phase === 'play' ? theirs() : null; if (s && blind(s)) save(); }
  /* the pictures in a life: the character's, everybody else's, and the ones in the story. Each by its name, with what it was drawn from */
  function drawnIn(s) {
    const all = new Map(), faces = s.faces || {}; if (s.pc.portrait) all.set('mug', faces.me);
    Object.keys(faces).filter((id) => id !== 'me').forEach((id) => all.set('p:' + id, faces[id]));
    s.log.forEach((e) => { if (e && e.t === 'gm' && e.img && e.id) all.set(String(e.id), e.shape + ' ' + e.by); }); return all;
  }
  const picsOf = (s) => [...drawnIn(s).keys()];
  /* whether a picture is new in one version of a life, or was drawn again, since another */
  function newIn(s, was) { const now = drawnIn(s), then = drawnIn(was); return (name) => now.has(name) && now.get(name) !== then.get(name); }
  /* whether a picture is the very same one in two versions of a life. After both have gone on, one number can stand for two different replies */
  function sharedBy(a, b) { const x = drawnIn(a), y = drawnIn(b), at = (s, name) => (s.log.find((e) => e && e.t === 'gm' && String(e.id) === name) || {}).text; return (name) => x.has(name) && x.get(name) === y.get(name) && at(a, name) === at(b, name); }
  /* Pictures that were finished in one version of a life while the story went on in another come along into that one. fresh: whether one is new
     there. Returns them as jobs for refreshPicture() */
  function bring(from, to, fresh) {
    const came = [], faces = from.faces || {}; to.faces = to.faces || {};
    from.log.forEach((h) => { const e = h && h.t === 'gm' && h.img && fresh(String(h.id)) && to.log.find((x) => x && x.t === 'gm' && x.id === h.id && x.text === h.text); if (e) { Object.assign(e, { img: 1, shape: h.shape, by: h.by }); came.push({ kind: 'scene', id: e.id }); } });
    Object.keys(faces).filter((id) => (id === 'me' ? from.pc.portrait && fresh('mug') : fresh('p:' + id) && (to.contacts || []).some((p) => p && p.id === id))).forEach((id) => { to.faces[id] = faces[id]; if (id === 'me') to.pc.portrait = 1; came.push({ kind: id === 'me' ? 'mug' : 'face', id: id }); });
    return came;
  }
  /* the ones from another version that the life in play doesn't have yet */
  function pinUp(from) { const had = new Set(picsOf(state)); bring(from, state, (name) => !had.has(name)).forEach(refreshPicture); }
  /* the page goes on from another version of the life in play. What was being typed stays */
  function goOnFrom(next, why) {
    const typed = $('act').value; clearDesk(); next.adult = state.adult; next.phase = 'play'; state = next; stood = snap();
    $('act').value = typed; growInput(); if (state.scene) setTab('story'); lifeNote = why; renderNoted();
  }
  /* the page drawn anew. The word about why stands below the last reply, so that has to be in view */
  function renderNoted() { render(); const n = $('tools') && $('tools').querySelector('[role="status"]'); if (n && tab === 'story') logEl.scrollTop += Math.max(0, n.getBoundingClientRect().bottom - logEl.getBoundingClientRect().bottom + 14); }
  /* Both have gone on from the same moment. The other one keeps the name, and this one goes on beside it under one of its own */
  function apart() {
    const from = state.gid, to = newGid(); try { if (!localStorage.getItem(LS_NOW)) localStorage.setItem(LS_NOW, from); } catch (e) { /* nothing kept */ }
    Safe.branched(from, to); Pics.copy(from, to, shownIn(state)); goBy(to);
    lifeNote = 'You went on with this life in two windows at once, so now there are two of it. Nothing is lost.';
  }
  /* a new name for the life in play. That alone isn't a move, so what the page had in hand goes by it too */
  function goBy(gid) { const name = { gid: gid, kept: newState().kept, split: Math.max(1, state.world.scenes) }; Object.assign(state, name); if (stood) stood = Object.assign({}, stood, name); }
  /* the pictures that have a place in a life */
  function shownIn(s) { const has = new Set(s.log.filter((e) => e.t === 'gm' && e.img).map((e) => String(e.id))); return (k) => k === 'mug' || k.indexOf('p:') === 0 || has.has(k); }

  /* stops whatever is being written, checked or rolled, and waits until it has let go, so that nothing lands in the wrong life */
  async function settled() { while (busy) { if (ctl) ctl.abort(); await new Promise((r) => setTimeout(r, 15)); } }
  /* takes away everything on the page that belonged to the life before */
  function clearDesk() {
    stopPictures(); forgetPast(); Voice.stop(); taleStop();
    draft = looking = null; draftBusy = gapAsked = false; openCards.clear(); editing = 0;
    draftNote = toolNote = closeNote = faultMsg = lifeNote = erasing = rival = ''; $('act').value = ''; growInput();
  }
  /* Two windows that wrote at the same instant can have left another version under the same name on the shelf. Before that is written over, what
     no other life here knows gets a name of its own. False when that won't fit */
  function makeRoom(s) {
    const raw = Shelf.read(s.gid), old = raw ? lifeOf(raw) : null; if (!old) return true;
    const known = (x) => !!x && (knows(x, old) || samePlay(printOf({ raw: JSON.stringify(x), s: x }), printOf({ raw: raw, s: old }))); if (known(s)) return true;
    if (Shelf.keys().some((k) => k !== s.gid && known(lifeOf(Shelf.read(k))))) return true;
    const to = newGid(); Safe.branched(s.gid, to); Pics.copy(s.gid, to, shownIn(old));
    return Shelf.put(to, JSON.stringify(Object.assign({}, old, { gid: to, kept: newState().kept, split: Math.max(1, (old.world || {}).scenes | 0) })));
  }
  /* puts the life in play on the shelf, so that another can take its place. False when it won't fit, and then nothing has changed */
  function shelve() {
    save(); if (state.phase !== 'play') follow();
    const kept = loadLocal(), list = [stored, kept && (!stored || kept.gid !== stored.gid) ? kept : null].filter((s) => s && s.pc);
    const had = Shelf.keys(), fresh = list.filter((s) => had.indexOf(s.gid) < 0);
    const done = had.length + fresh.length <= LIFE_CAP && list.every((s) => makeRoom(s) && Shelf.put(s.gid, JSON.stringify(s)));
    if (!done) fresh.forEach((s) => Shelf.drop(s.gid));
    return done;
  }
  const noRoom = () => (Shelf.keys().length >= LIFE_CAP ? 'This browser keeps ' + LIFE_CAP + ' lives beside the one you’re playing, and they’re all taken. Delete one first.' : 'There’s no room left in this browser to keep another life. Delete one you’re done with first.') + ' Nothing has changed.';
  function enter(next) { clearDesk(); jarReset(); next.adult = state.adult; next.phase = 'play'; state = next; takeOver(); show('play'); setTab('story'); }

  /* every life but the one in play, the latest first */
  function otherLives() {
    const mine = state.phase === 'play' ? state.gid : stored ? stored.gid : '', kept = loadLocal(), out = Shelf.keys().map((k) => lifeOf(Shelf.read(k)));
    if (kept && !out.some((s) => s && s.gid === kept.gid)) out.push(kept);
    return out.filter((s) => s && s.gid !== mine).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }
  async function openLife(gid) {
    await settled();
    const raw = Shelf.read(gid), s = otherLives().find((x) => x.gid === gid); let next = null; if (!s) return;
    try { next = hydrate(s); } catch (e) { lifeNote = CLOSED; renderLives(); return; }
    /* one comes off as the other goes on, so a full shelf is no obstacle */
    Shelf.drop(gid);
    if (!shelve()) { if (raw) Shelf.put(gid, raw); lifeNote = noRoom(); renderLives(); return; }
    /* first it takes its new place exactly as it was, so that it is kept even if its next save doesn't fit */
    if (raw) { try { localStorage.setItem(LS_KEY, raw); } catch (e) { /* the page still has it */ } }
    /* a life keeps its tone and its picture style. The models, the voice and the rest go by this browser */
    const set = Object.assign({}, state.settings); OF_LIFE.forEach((k) => { set[k] = next.settings[k]; }); next.settings = fixSettings(set);
    enter(next); save(); render();
  }
  /* a copy of this moment, to go another way from later. Play goes on in the one you're in */
  const momentOf = () => { const e = state.log.slice().reverse().find((x) => x.t === 'gm'); return [state.gid, state.log.length, e ? e.id : 0].join(); };
  function branchLife() {
    if (busy || state.phase !== 'play' || momentOf() === branched) return;
    save();
    const s = JSON.parse(JSON.stringify(stored)), from = s.gid;
    s.gid = newGid(); s.split = Math.max(1, s.world.scenes);
    if (Shelf.keys().length >= LIFE_CAP || !Shelf.put(s.gid, JSON.stringify(s))) lifeNote = noRoom();
    else { branched = momentOf(); Safe.branched(from, s.gid); Pics.copy(from, s.gid, shownIn(s)); lifeNote = 'This moment is kept as a second life. Carry on here, or open the other one under More to go a different way.'; }
    renderLives(); renderTools();
  }
  function eraseLife(gid) {
    const kept = loadLocal(); erasing = lifeNote = ''; Safe.erased(gid); Shelf.drop(gid);
    if (kept && kept.gid === gid) { try { localStorage.removeItem(LS_KEY); } catch (e) { /* nothing kept */ } }
    Pics.forget(gid); if (state.phase === 'play') { renderLives(); renderTools(); } else renderTitle();
  }
  /* another life beside this one, which waits as it is */
  async function anotherLife() {
    await settled(); save();
    if (stored && Shelf.keys().length >= LIFE_CAP) { lifeNote = noRoom(); renderLives(); return; }
    clearDesk(); show('create'); renderSettings(); drawForm(); $('roomWarn').hidden = true; $('create').scrollTop = 0;
  }

  /* ---------- the shelf, on the title screen and under More ---------- */
  let erasing = '', lifeNote = '', branched = '';
  function playedOn(t) {
    const day = (x) => new Date(x).setHours(0, 0, 0, 0), days = Math.round((day(Date.now()) - day(t)) / 864e5), d = new Date(t);
    return days < 1 ? 'today' : days < 2 ? 'yesterday' : 'on ' + d.toLocaleDateString('en-GB', Object.assign({ day: 'numeric', month: 'long' }, d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : null));
  }
  /* where a life has got to, and where it split off when it is a branch */
  function whereText(s, seen) {
    const w = s.world || {}, n = Math.max(1, w.scenes | 0), at = ' at ' + inText(str(w.spot, 60) || 'Marchbanks House') + (s.savedAt ? ', played ' + playedOn(s.savedAt) : '') + '.';
    return !s.split ? seen + n + at : s.split === n ? 'Split off at scene ' + n + at : seen + n + at + ' Split off at scene ' + s.split + '.';
  }
  function lifeFace(s) {
    const look = trim(str(s.pc.picLook || s.pc.look, LOOK_MAX)) || 'an adult', n = el('span', 'mug'), drawn = () => photofit(settledLook(look, readPro('', look), s.pc.name), newPicks());
    n.setAttribute('aria-hidden', 'true');
    if (!s.pc.portrait) { n.append(drawn()); return n; }
    const i = el('img'); i.alt = ''; n.append(i); Pics.url(s.gid + ':mug').then((u) => { if (u) i.src = u; else i.replaceWith(drawn()); });
    return n;
  }
  function lifeSlip(s) {
    const li = el('li', 'paper life'), words = el('div', 'words'), row = el('div', 'actions'), ready = $('adult').checked && !!apiKey && !Safe.looking(), told = Array.isArray(s.chronicle) ? s.chronicle : [];
    const name = el('b', '', str(s.pc.name, 40)), last = el('p', 'last', str(told[told.length - 1], 160)); name.dir = last.dir = 'auto';
    words.append(name, el('p', '', whereText(s, 'Scene '))); if (last.textContent) words.append(last);
    if (erasing === s.gid) {
      words.append(el('p', 'sure', 'Erase this life and its pictures for good' + (Safe.on ? ', on all your devices?' : '?')));
      row.append(btn('ghost danger', 'Erase it', () => eraseLife(s.gid)), btn('ghost', 'Keep it', () => { erasing = ''; renderLives(); }));
    } else {
      const open = btn('ghost', 'Open', () => openLife(s.gid)), del = btn('ghost quiet', 'Delete', () => { erasing = s.gid; renderLives(); });
      open.disabled = !ready; open.setAttribute('aria-label', 'Open the life of ' + s.pc.name); del.setAttribute('aria-label', 'Delete the life of ' + s.pc.name); row.append(open, del);
    }
    li.append(lifeFace(s), words, row); return li;
  }
  function renderLives() {
    const playing = state.phase === 'play', host = $(playing ? 'shelfMore' : 'shelfTitle'), n = $('livesNote'), list = otherLives();
    $('shelfTitle').textContent = $('shelfMore').textContent = ''; host.hidden = !list.length;
    if (list.length) { const ul = el('ul', 'lives'); list.forEach((s) => ul.append(lifeSlip(s))); host.append(el(playing ? 'h4' : 'h2', '', list.length > 1 ? 'Your other lives' : 'Your other life'), ul); }
    if (!playing && lifeNote) { const p = el('p', 'note', lifeNote); p.setAttribute('role', 'alert'); host.prepend(p); host.hidden = false; }
    n.textContent = playing ? lifeNote : ''; n.hidden = !n.textContent;
    $('branchBtn').disabled = playing && momentOf() === branched;
  }
