  /* ---------- saving ---------- */
  /* At the owner's own address every life is also kept in a safe, sealed. js/safe.js does that, and only the page there has it: it takes all of
     these over. In the file they do nothing, and what happens in this browser stays in it */
  const none = () => null, Safe = { on: false, start: none, show: none, aside: none, looking: () => false, kept: none, erased: none, drew: none, branched: none, nowCalled: () => [], find: async () => null };
  function snap() { const s = JSON.parse(JSON.stringify(state)); s.log = s.log.slice(-120); s.savedAt = Date.now(); return s; }
  function textAt(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function loadLocal() {
    try { const raw = localStorage.getItem(LS_KEY); if (!raw) return null; const s = JSON.parse(raw); if (!isLife(s)) return null; if (!s.gid) s.gid = 'g' + (s.savedAt || 0).toString(36); return s; }
    catch (e) { return null; }
  }
  function save() {
    if (state.phase !== 'play' || !state.pc || redoing) return;
    const other = theirs(), on = wentOn(); if (other) { if (!on && !blind(other)) { stored = other; setTimeout(follow, 0); return; } apart(); }
    if (on) count(); const s = snap(), raw = JSON.stringify(s); state.savedAt = s.savedAt; stored = s;
    try { localStorage.setItem(homeOf(s.gid), raw); localOK = true; wrote = raw; stood = s; } catch (e) { localOK = false; }
    Safe.kept();
  }
  function saveSettings() { try { localStorage.setItem(LS_SET, JSON.stringify(state.settings)); } catch (e) { /* not kept */ } save(); Safe.kept(); }
  /* ends the life in play. The others stay, and so does this one when another window has played on with it: that wasn't what was erased here */
  async function wipe() {
    await settled();
    const further = theirs(), gid = state.gid, name = state.pc.name;
    if (!further) { Safe.erased(gid); try { localStorage.removeItem(homeOf(gid)); } catch (e) { /* nothing stored */ } Pics.forget(gid); }
    clearDesk(); if (further) lifeNote = name + '’s life had gone further in another window before you erased it here, so it stays.';
    state = Object.assign(newState(), { adult: state.adult, settings: state.settings });
    reread(); if (!stored && !Shelf.keys().length && !olderLives()) Pics.clear();
    show('title'); render();
  }
  /* wants and limits stay out of the file unless the player ticks the box beside the button */
  function downloadSave() {
    const s = Object.assign({}, stored || snap()), a = document.createElement('a');
    if ($('saveWants').checked) s.wants = wants;
    a.href = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
    a.download = 'good-standing-' + (s.pc ? s.pc.name.replace(/[^\w]+/g, '-').toLowerCase() : 'save') + '.json';
    document.body.append(a); a.click(); a.remove(); filed = momentOf();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function loadSaveFile(file) {
    const r = new FileReader(), say = (t) => { if (state.phase === 'play') $('saveNote').textContent = t; else { lifeNote = t; renderTitle(); } };
    r.onload = async () => {
      const s = lifeOf(String(r.result)); let next = null;
      try { if (s) next = hydrate(s); } catch (e) { /* said below */ }
      if (!next) { say(whyNot(String(r.result))); return; }
      await settled();
      if (!shelve()) { say(noRoom()); return; }
      /* pictures don't travel in the file. A copy of a life that is still here gets an id of its own, so that neither replaces the other.
         Where there is a safe it always does, because the safe may have that life too, or know that it was erased */
      if (Safe.on || Shelf.keys().indexOf(next.gid) >= 0) next.gid = newGid();
      next.log.forEach((e) => { if (e.t === 'gm') { e.img = 0; e.blur = 0; } });
      next.pc.portrait = 0; next.faces = {};
      next.kept = newState().kept;
      if (s.wants && !wants.set) { wants = fixWants(s.wants); saveWants(); }
      enter(next); save(); render(); filed = momentOf();
    };
    r.readAsText(file);
  }
