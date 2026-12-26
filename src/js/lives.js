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
  /* Another tab may have opened another life since. Then this one is saved on the shelf, never on top of that one */
  function homeOf(gid) { let now = ''; try { now = localStorage.getItem(LS_NOW) || ''; } catch (e) { /* nothing kept */ } return now && now !== gid ? LS_LIFE + gid : LS_KEY; }
  function takeOver() { try { localStorage.setItem(LS_NOW, state.gid); } catch (e) { /* nothing kept */ } Shelf.drop(state.gid); remindAt = state.world.scenes + 3; filed = ''; }

  /* stops whatever is being written, checked or rolled, and waits until it has let go, so that nothing lands in the wrong life */
  async function settled() { while (busy) { if (ctl) ctl.abort(); await new Promise((r) => setTimeout(r, 15)); } }
  /* takes away everything on the page that belonged to the life before */
  function clearDesk() {
    stopPictures(); forgetPast(); Voice.stop(); taleStop();
    draft = looking = null; draftBusy = gapAsked = false; openCards.clear(); editing = 0;
    draftNote = toolNote = closeNote = faultMsg = lifeNote = erasing = rival = ''; $('act').value = ''; growInput();
  }
  /* puts the life in play on the shelf, so that another can take its place. False when it won't fit, and then nothing has changed */
  function shelve() {
    save();
    const kept = loadLocal(), list = [stored, kept && (!stored || kept.gid !== stored.gid) ? kept : null].filter((s) => s && s.pc);
    const had = Shelf.keys(), fresh = list.filter((s) => had.indexOf(s.gid) < 0);
    const done = had.length + fresh.length <= LIFE_CAP && list.every((s) => Shelf.put(s.gid, JSON.stringify(s)));
    if (!done) fresh.forEach((s) => Shelf.drop(s.gid));
    return done;
  }
  const noRoom = () => (Shelf.keys().length >= LIFE_CAP ? 'This browser keeps ' + LIFE_CAP + ' lives beside the one you’re playing, and they’re all taken. Delete one first.' : 'There’s no room left in this browser to keep another life. Delete one you’re done with first.') + ' Nothing has changed.';
  function enter(next) { clearDesk(); next.adult = state.adult; next.phase = 'play'; state = next; takeOver(); show('play'); setTab('story'); }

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
    const s = JSON.parse(JSON.stringify(stored)), from = s.gid, has = new Set(s.log.filter((e) => e.t === 'gm' && e.img).map((e) => String(e.id)));
    s.gid = newGid(); s.split = Math.max(1, s.world.scenes);
    if (Shelf.keys().length >= LIFE_CAP || !Shelf.put(s.gid, JSON.stringify(s))) lifeNote = noRoom();
    else { branched = momentOf(); Safe.branched(from, s.gid); Pics.copy(from, s.gid, (k) => k === 'mug' || k.indexOf('p:') === 0 || has.has(k)); lifeNote = 'This moment is kept as a second life. Carry on here, or open the other one under More to go a different way.'; }
    renderLives(); renderTools();
  }
  function eraseLife(gid) {
    const kept = loadLocal(); erasing = lifeNote = ''; Shelf.drop(gid);
    if (kept && kept.gid === gid) { try { localStorage.removeItem(LS_KEY); } catch (e) { /* nothing kept */ } }
    Pics.forget(gid); Safe.erased(gid); if (state.phase === 'play') { renderLives(); renderTools(); } else renderTitle();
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
