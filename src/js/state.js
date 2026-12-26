  /* ---------- state ---------- */
  function newState() {
    return {
      v: 1, phase: 'title', adult: false, settings: fixSettings({}), pc: null, seq: 0, gid: '',
      world: { step: 5, king: false, kingNext: false, scenes: 0, district: 'wrack', place: 'The Wrack' },
      job: null, jobsDone: [], contacts: [], chronicle: [], log: [], turns: [],
      /* lines: how many lines the record has had in all. tale: the summary of the older ones, see tale.js */
      lines: 0, tale: { text: '', n: 0, own: 0 },
      pending: null, suggestions: [], events: [], flags: { down: false, claimed: false }, lastRequest: null, savedAt: 0,
      /* scene: a private scene in progress. offer: who the game master says would like one. note: the player's standing note */
      scene: null, offer: '', note: '', lastCall: 0, crossing: '',
      /* the scene at which this life split off from another, or 0 */
      split: 0,
      /* whose portrait is kept, and the look it shows: { me: '...', p1a2b: '...' } */
      faces: {}
    };
  }
  function hydrate(s) {
    const out = Object.assign(newState(), s);
    delete out.wants;
    out.settings = fixSettings(Object.assign({}, s.settings || {}));
    out.world = Object.assign(newState().world, s.world || {});
    out.flags = Object.assign({ down: false, claimed: false }, s.flags || {});
    ['jobsDone', 'contacts', 'chronicle', 'log', 'turns', 'suggestions', 'events'].forEach((k) => { if (!Array.isArray(out[k])) out[k] = []; });
    if (!DISTRICTS[out.world.district]) out.world.district = 'wrack';
    out.seq = out.seq | 0;
    out.log.forEach((e) => { if (e.t === 'gm' && !e.id) e.id = ++out.seq; });
    if (typeof out.gid !== 'string' || !/^[\w-]{1,40}$/.test(out.gid)) out.gid = newGid();
    out.split = Math.max(0, num(out.split) | 0);
    out.chronicle = out.chronicle.filter((c) => typeof c === 'string'); out.lines = Math.max(out.chronicle.length, num(out.lines) | 0); out.tale = readTale(out.tale, out.lines);
    if (out.pc) {
      if (typeof out.pc.picLook !== 'string' || !out.pc.picLook) out.pc.picLook = defaultLook(out.pc.look, out.pc.origin);
      if (typeof out.pc.wear !== 'string') out.pc.wear = CALLING_LOOK[out.pc.calling] || '';
    }
    /* builds 1 and 2 kept a name, a note and a look. Every record is checked again here, so a file can't carry in what the game wouldn't allow */
    out.contacts = out.contacts.filter((c) => c && typeof c === 'object' && str(c.name, 40)).slice(0, 60).map(person);
    const with1 = out.scene && out.contacts.find((p) => p.id === out.scene.who);
    out.scene = with1 && canPartner(with1) && out.settings.tone !== 'standard' ? { who: with1.id, beats: out.scene.beats | 0 } : null;
    if (typeof out.offer !== 'string') out.offer = '';
    out.note = noteOk(out.note) ? str(out.note, 240) : '';
    out.lastCall = out.lastCall | 0;
    if (!castBy(out.crossing)) out.crossing = '';
    const kept = out.faces && typeof out.faces === 'object' ? out.faces : {}; out.faces = {};
    Object.keys(kept).slice(0, 60).forEach((k) => { if (typeof kept[k] === 'string') out.faces[k] = kept[k].slice(0, LOOK_MAX); });
    if (out.pc && out.pc.portrait && !('me' in kept)) out.faces.me = trim(str(out.pc.picLook, LOOK_MAX));
    return out;
  }
  let state = newState();
  let stored = null, localOK = true, busy = false, ctl = null, tab = 'story', faultMsg = '', userScrolled = false;
  const app = $('app'), logEl = $('view-story');
