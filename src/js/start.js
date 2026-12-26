  function start() {
    stored = loadLocal();
    state = newState();
    try { state.adult = localStorage.getItem(LS_ADULT) === '1'; } catch (e) { state.adult = false; }
    try { const s = JSON.parse(localStorage.getItem(LS_SET) || 'null'); if (s && typeof s === 'object') state.settings = fixSettings(Object.assign({}, s)); } catch (e) { /* defaults */ }
    const s1 = cardGroup($('originCards'), 'origin', ORIGINS, 'wrackborn');
    const s2 = cardGroup($('callingCards'), 'calling', CALLINGS.map((c) => Object.assign({ tag: STATS.filter((s) => c.stats[s] > 0).map((s) => cap(s) + ' +' + c.stats[s]).join(', ') }, c)), 'slip');
    const s3 = cardGroup($('hookCards'), 'hook', HOOKS, 'ledger');
    s1(); s2(); s3(); meetCards();
    codex($('ctDistricts'), Object.keys(DISTRICTS).map((k) => [DISTRICTS[k].name, DISTRICTS[k].line]));
    codex($('ctPowers'), POWERS);
    codex($('ctPeoples'), ORIGINS.map((o) => [o.name, o.line + ' ' + o.perk]));
    codex($('ctTerms'), TERMS);
    buildCity();
    wire();
    Water.init(); Water.over($('mast')); Water.moves(state.settings.motion);
    show(state.phase); setTab('story'); render(); Water.flood();
    $('title').addEventListener('scroll', Water.follow, { passive: true });
    window.addEventListener('resize', scenery);
    loadModels();
  }
  start();
