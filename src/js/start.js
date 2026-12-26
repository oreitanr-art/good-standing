  function start() {
    stored = loadLocal();
    state = newState();
    try { state.adult = localStorage.getItem(LS_ADULT) === '1'; } catch (e) { state.adult = false; }
    try { const s = JSON.parse(localStorage.getItem(LS_SET) || 'null'); if (s && typeof s === 'object') state.settings = fixSettings(Object.assign({}, s)); } catch (e) { /* defaults */ }
    const s1 = cardGroup($('originCards'), 'origin', ORIGINS, 'final');
    const s2 = cardGroup($('callingCards'), 'calling', CALLINGS.map((c) => Object.assign({ tag: STATS.filter((s) => c.stats[s] > 0).map((s) => cap(s) + ' +' + c.stats[s]).join(', ') }, c)), 'host');
    const s3 = cardGroup($('hookCards'), 'hook', HOOKS, 'box');
    s1(); s2(); s3(); meetCards();
    /* the tone is a note to the game master, and nothing anybody on campus would tell you */
    fill($('cpCanon'), CANON.filter((c) => c[0] !== 'Tone'), (c) => { const n = el('p'); n.append(el('b', '', c[0]), ' ' + c[1]); return n; });
    wire();
    Safe.start(); show(state.phase); setTab('story'); render();
    loadModels();
  }
  start();
