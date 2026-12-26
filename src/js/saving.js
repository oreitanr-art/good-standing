  /* ---------- saving ---------- */
  function snap() { const s = JSON.parse(JSON.stringify(state)); s.log = s.log.slice(-120); s.savedAt = Date.now(); return s; }
  function loadLocal() {
    try { const raw = localStorage.getItem(LS_KEY); if (!raw) return null; const s = JSON.parse(raw); if (!s || s.v !== 1 || !s.pc) return null; if (!s.gid) s.gid = 'g' + (s.savedAt || 0).toString(36); return s; }
    catch (e) { return null; }
  }
  function save() {
    if (state.phase !== 'play' || !state.pc || redoing) return;
    const s = snap(); state.savedAt = s.savedAt; stored = s;
    try { localStorage.setItem(homeOf(s.gid), JSON.stringify(s)); localOK = true; } catch (e) { localOK = false; }
  }
  function saveSettings() { try { localStorage.setItem(LS_SET, JSON.stringify(state.settings)); } catch (e) { /* not kept */ } save(); }
  /* ends the life in play. The others stay */
  async function wipe() {
    await settled();
    const gid = state.gid; try { localStorage.removeItem(homeOf(gid)); } catch (e) { /* nothing stored */ }
    clearDesk(); Pics.forget(gid);
    state = Object.assign(newState(), { adult: state.adult, settings: state.settings });
    stored = loadLocal(); if (!stored && !Shelf.keys().length) Pics.clear();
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
      if (!next) { say('That file isn’t a Good Standing save.'); return; }
      await settled();
      if (!shelve()) { say(noRoom()); return; }
      /* pictures don't travel in the file. A copy of a life that is still here gets an id of its own, so that neither replaces the other */
      if (Shelf.keys().indexOf(next.gid) >= 0) next.gid = newGid();
      next.log.forEach((e) => { if (e.t === 'gm') { e.img = 0; e.blur = 0; } });
      next.pc.portrait = 0; next.faces = {};
      if (s.wants && !wants.set) { wants = fixWants(s.wants); saveWants(); }
      enter(next); save(); render(); filed = momentOf();
    };
    r.readAsText(file);
  }
