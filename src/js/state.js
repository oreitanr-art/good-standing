  /* ---------- state ----------
     Every field a later stage fills is here from the start, so that a life begun now still opens when the term can be played to its end. */
  const RUMOUR_MAX = 6, SCRUTINY_MAX = 5, FROM_MAX = 200, HANDS_MAX = 40;
  function newState() {
    return {
      v: 2, game: GAME, phase: 'title', adult: false, settings: fixSettings({}), pc: null, seq: 0, gid: '',
      /* place: a key of PLACES. spot: the words the player sees */
      world: { scenes: 0, place: 'common', spot: 'The common room' },
      job: null, jobsDone: [], contacts: [], chronicle: [], log: [], turns: [],
      /* lines: how many lines the record has had in all. tale: the summary of the older ones, see tale.js */
      lines: 0, tale: { text: '', n: 0, own: 0 },
      pending: null, suggestions: [], events: [], lastRequest: null, savedAt: 0,
      /* down: out cold, and not awake again yet. inspected: how often the house has been searched. spared: the week in which someone who came back late was last kept on their feet. weekDone: the last week whose event has happened in the story */
      flags: { down: false, inspected: 0, nicknamed: false, fileHandedOver: false, spared: 0, weekDone: 0 },
      /* until which scene someone is drunk: me, or a person's id */
      drunk: { me: 0 },
      /* a person's id -> casual, open or exclusive. Missing means that nothing has been said */
      agreements: {},
      /* how the nine pairs in TIES stand with each other, in the same order */
      ties: TIES.map((t) => t.warm),
      /* drawn: what came out of it, the latest last. own: what the player wrote. on: the dare on the table. due: what the dare being done pays.
         chores: how often passing was paid for */
      jar: { drawn: [], own: [], on: null, due: null, chores: 0 }, chat: [], columns: [],
      /* who is selling the house out. It never goes into a prompt or onto the page before week 11 */
      secret: '', hearing: { money: 0, members: 1, record: 2, proof: 0 },
      /* scene: a private scene in progress. offer: who the game master says would like one. note: the player's standing note */
      scene: null, offer: '', note: '', lastCall: 0, crossing: '',
      /* the scene at which this life split off from another, or 0 */
      split: 0,
      /* whose portrait is kept, and the look it shows: { me: '...', p1a2b: '...' } */
      faces: {},
      /* which version in the owner's safe this life was built on, and the ones before it, see safe.js. In the file there is no safe, and it stays empty */
      kept: { n: 0, tag: '', print: '', from: [] },
      /* how often each window of a browser has gone on with this life, the latest last, see lives.js */
      hands: {}
    };
  }
  const pickLeak = () => { const all = Object.keys(LEAKS); return all[Math.floor(Math.random() * all.length)]; };
  /* the ordinary shape of a life, from whatever a save holds. Every number, name and look is checked again here, so a file can't carry in
     what the game wouldn't allow */
  function hydrate(s) {
    const out = newState(), fresh = newState(), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    /* what the page doesn't know is left out */
    Object.keys(fresh).forEach((k) => { if (s[k] !== undefined) out[k] = s[k]; });
    out.v = fresh.v; out.game = GAME;
    out.settings = fixSettings(Object.assign({}, s.settings || {}));
    ['jobsDone', 'contacts', 'chronicle', 'log', 'turns', 'suggestions', 'events'].forEach((k) => { if (!Array.isArray(out[k])) out[k] = []; });
    const w = obj(s.world), place = PLACES[w.place] ? w.place : fresh.world.place, scenes = within(w.scenes, 0, 99999, 0);
    out.world = { scenes: scenes, place: place, spot: str(w.spot, 48) || PLACES[place].name };
    out.seq = out.seq | 0;
    /* a story with a hole in it stays closed as it is. Opened, its next save would replace it with less */
    if (out.log.concat(out.turns).some((e) => !e || typeof e !== 'object')) throw new Error('unreadable');
    out.log.forEach((e) => { if (e.t === 'gm' && !e.id) e.id = ++out.seq; });
    out.events = texts(out.events, 12, 2000).filter((e) => !underage(e)); out.suggestions = texts(out.suggestions, 3, 64);
    if (typeof out.gid !== 'string' || !/^[\w-]{1,40}$/.test(out.gid)) out.gid = newGid();
    out.split = Math.max(0, num(out.split) | 0);
    out.chronicle = out.chronicle.filter((c) => typeof c === 'string'); out.lines = Math.max(out.chronicle.length, num(out.lines) | 0); out.tale = readTale(out.tale, out.lines);
    out.pc = readPc(obj(s.pc)); out.pending = normCheck(s.pending);
    const job = obj(s.job); out.job = str(job.title, 60) ? { title: str(job.title, 60), objective: str(job.objective, 170) } : null;
    out.jobsDone = out.jobsDone.filter((j) => j && str(j.title, 60)).slice(0, 12).map((j) => ({ title: str(j.title, 60), status: j.status === 'failed' ? 'failed' : 'done' }));

    const raw = out.contacts.filter((c) => c && typeof c === 'object' && str(c.name, 40)).slice(0, 60), f = obj(s.flags), week = clockAt(scenes).week.n;
    /* whether the file on the house has left Imogen's hands is worked out from what has happened, never read from the save */
    out.flags = { down: !!f.down, inspected: within(f.inspected, 0, 99, 0), nicknamed: !!f.nicknamed, fileHandedOver: week >= FILE_WEEK || raw.some((c) => fileGone(c.cast, readArc(c.arc))), spared: within(f.spared, 0, WEEKS.length, 0), weekDone: within(f.weekDone, 0, WEEKS.length, 0) };
    out.contacts = raw.map((c) => person(c, out.flags));
    const here = (id) => out.contacts.some((p) => p.id === id), drunk = obj(s.drunk), said = obj(s.agreements), jar = obj(s.jar), hearing = obj(s.hearing);
    out.drunk = { me: 0 }; Object.keys(drunk).filter((id) => id === 'me' || here(id)).forEach((id) => { out.drunk[id] = within(drunk[id], 0, scenes + DRUNK_FOR, 0); });
    out.agreements = {}; Object.keys(said).filter((id) => AGREED.indexOf(said[id]) >= 0 && canPartner(out.contacts.find((p) => p.id === id), out.flags)).forEach((id) => { out.agreements[id] = said[id]; });
    out.ties = TIES.map((t, i) => within(Array.isArray(s.ties) ? s.ties[i] : null, -2, 2, t.warm));
    /* nothing the player could read later gets past the word lists by coming in a file */
    const clean = (v, n) => (Array.isArray(v) ? v : []).filter((x) => x && !underage(JSON.stringify(x)) && !NSFW.test(JSON.stringify(x))).slice(-n);
    out.jar = readJar(jar, clean, here);
    out.chat = clean(s.chat, 80); out.columns = clean(s.columns, 12);
    out.secret = LEAKS[s.secret] ? s.secret : pickLeak();
    Object.keys(HEARING).forEach((k) => { out.hearing[k] = within(hearing[k], 0, 5, fresh.hearing[k]); });

    const with1 = out.scene && out.contacts.find((p) => p.id === out.scene.who);
    out.scene = with1 && canPartner(with1, out.flags) && out.drunk.me <= scenes && !(out.drunk[with1.id] > scenes) && out.settings.tone !== 'standard' ? { who: with1.id, beats: out.scene.beats | 0 } : null;
    if (typeof out.offer !== 'string') out.offer = '';
    out.note = noteOk(out.note) ? str(out.note, 240) : '';
    out.lastCall = out.lastCall | 0;
    if (!castBy(out.crossing)) out.crossing = '';
    const faces = obj(out.faces), base = obj(s.kept), word = (v) => (typeof v === 'string' && /^[\w.-]{1,60}$/.test(v) ? v : ''); out.faces = {};
    Object.keys(faces).slice(0, 60).forEach((k) => { if (typeof faces[k] === 'string') out.faces[k] = faces[k].slice(0, LOOK_MAX); });
    if (out.pc.portrait && !('me' in faces)) out.faces.me = trim(str(out.pc.picLook, LOOK_MAX));
    out.hands = {}; Object.keys(obj(s.hands)).filter((k) => /^w[a-z\d]{1,12}$/.test(k)).slice(-HANDS_MAX).forEach((k) => { out.hands[k] = within(s.hands[k], 0, 1e9, 0); });
    out.kept = { n: within(base.n, 0, 1e9, 0), tag: word(base.tag), print: word(base.print), from: (Array.isArray(base.from) ? base.from : []).map(word).filter(Boolean).slice(0, FROM_MAX) };
    return out;
  }
  /* the player's character. Someone who reads as under 21 is given no look at all, and the Ledger asks for one */
  function readPc(pc) {
    const o = ORIGINS.find((x) => x.id === pc.origin) || ORIGINS[0], c = CALLINGS.find((x) => x.id === pc.calling) || CALLINGS[0], stats = {}, max = within(pc.energyMax, 1, 7, c.energy + o.energy);
    STATS.forEach((k) => { stats[k] = within(pc.stats && pc.stats[k], 0, 4, 0); });
    const grown = (t) => { const v = str(t, LOOK_MAX), said = ageSaid(v); return underage(v) || (said && said < PARTNER_AGE) ? '' : v; };
    return { name: (!underage(pc.name) && str(pc.name, 40)) || NAMES[0], look: grown(pc.look), picLook: grown(pc.picLook) || defaultLook(grown(pc.look)), wear: typeof pc.wear === 'string' && !underage(pc.wear) ? str(pc.wear, WEAR_MAX) : CALLING_LOOK[c.id],
      origin: o.id, originName: o.name, calling: c.id, callingName: c.name, perk: o.perk, stats: stats, energy: within(pc.energy, 0, max, max), energyMax: max,
      rumour: within(pc.rumour, 0, RUMOUR_MAX, 0), scrutiny: within(pc.scrutiny, 0, SCRUTINY_MAX, 0), cash: within(pc.cash, 0, 999999, 0), gear: texts(pc.gear, 14, 60), conditions: texts(pc.conditions, 8, 40), portrait: pc.portrait ? 1 : 0 };
  }
  let state = newState();
  let stored = null, localOK = true, busy = false, ctl = null, tab = 'story', faultMsg = '', userScrolled = false;
  const app = $('app'), logEl = $('view-story');
