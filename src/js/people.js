  /* ---------- people ----------
     Everyone the player knows is one record in state.contacts. Trust and pull run 0 to 5 and are only ever shown as words. */
  const PARTNER_AGE = 21, PEOPLE_CAP = 24, FACT_CAP = 14;
  /* FILE_WEEK: the week in which Imogen's file on the house leaves her hands, if it hasn't before. DRUNK_FOR: how many scenes it takes to
     wear off. AGREED: what two people can have said to each other */
  const FILE_WEEK = 10, DRUNK_FOR = 3, AGREED = ['casual', 'open', 'exclusive'];
  const newId = (pre) => pre + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  const PRO = {
    she: { s: 'she', o: 'her', p: 'her', many: false },
    he: { s: 'he', o: 'him', p: 'his', many: false },
    they: { s: 'they', o: 'them', p: 'their', many: true }
  };
  const pro = (p) => PRO[p.pro] || PRO.they;
  const verb = (p, one, many) => (pro(p).many ? many : one);
  const firstName = (p) => String(p.name || '').split(/\s+/)[0];
  /* whose door it is, by its colour: their own for the cast, one of the spare tins for anybody else, and always the same one */
  const SPARE_PAINT = ['#f3a9ea', '#ffd166', '#a2e277', '#a9c4ff', '#ffb290'];
  const doorOf = (p) => { const c = p && p.cast && castBy(p.cast); let n = 0; for (const x of String((p && p.name) || '')) n = (n * 31 + x.charCodeAt(0)) >>> 0; return c ? c.door : SPARE_PAINT[n % SPARE_PAINT.length]; };
  const paintDoor = (node, p) => { node.style.setProperty('--door', doorOf(p)); return node; };
  const TRUST_SAYS = [
    (S, p) => S + ' ' + verb(p, 'doesn’t', 'don’t') + ' trust you.',
    (S, p) => S + verb(p, '’s', '’re') + ' careful around you.',
    (S, p) => S + ' ' + verb(p, 'gives', 'give') + ' you the benefit of the doubt.',
    (S, p) => S + ' ' + verb(p, 'trusts', 'trust') + ' you with small things.',
    (S, p) => S + ' ' + verb(p, 'tells', 'tell') + ' you things that could hurt ' + pro(p).o + '.',
    (S, p) => S + '’d put ' + pro(p).p + ' life in your hands.'
  ];
  const PULL_SAYS = [
    () => 'There’s nothing between you yet.',
    (S, p) => S + verb(p, '’s', '’ve') + ' noticed you.',
    (S, p) => S + ' ' + verb(p, 'finds', 'find') + ' reasons to stay a little longer.',
    (S, p) => S + ' ' + verb(p, 'wants', 'want') + ' you, and ' + verb(p, 'hasn’t', 'haven’t') + ' decided what to do about it.',
    (S, p) => S + verb(p, '’s', '’ve') + ' stopped pretending otherwise.',
    (S, p) => S + verb(p, '’s', '’ve') + ' made up ' + pro(p).p + ' mind about you.'
  ];
  const trustSays = (p) => TRUST_SAYS[p.trust](cap(pro(p).s), p);
  const pullSays = (p) => (!pullCap(p) ? '' : PULL_SAYS[p.pull](cap(pro(p).s), p));
  const standing = (p) => (trustSays(p) + ' ' + pullSays(p)).trim();
  /* the same, for the game master, who is not the "you" in it */
  const standingFor = (p) => standing(p).replace(/\byour\b/g, 'the character’s').replace(/\byou\b/g, 'the character');

  /* anyone on record as under 21, or described as young, can never be a partner, whatever is written later */
  const readsYoung = (p) => (p.age > 0 && p.age < PARTNER_AGE) || (ageSaid(p.look) > 0 && ageSaid(p.look) < PARTNER_AGE) || underage(p.look) || underage(p.wear) || (!p.age && underage(p.note + ' . ' + p.manner));
  /* Two of the cast aren't free. Dot never is, and Imogen isn't while the file on the house is hers. Only the app says when that changes,
     so no reply can talk it round. `flags` is for a save that is still being read */
  const freeTo = (p, flags) => { const c = p.cast && castBy(p.cast); return !c || !c.partner || (c.partner === 'file' && !!(flags || state.flags).fileHandedOver); };
  const canPartner = (p, flags) => !!p && !p.lock && p.age >= PARTNER_AGE && freeTo(p, flags);
  /* how far their pull can go. Imogen may be tempted before the file is gone, and nothing more */
  const pullCap = (p, flags) => (p.lock ? 0 : freeTo(p, flags) ? 5 : castBy(p.cast).partner === 'file' ? 2 : 0);
  /* her third turning point is where she signs the file over to somebody else */
  const fileGone = (key, arc) => { const c = castBy(key); return !!c && c.partner === 'file' && !!arc.done[2] && arc.done[2].how === 'well'; };
  function handOver() {
    if (state.flags.fileHandedOver) return;
    state.flags.fileHandedOver = true;
    const p = state.contacts.find((x) => !x.lock && x.cast && castBy(x.cast).partner === 'file'); if (!p) return;
    state.log.push({ t: 'sys', text: firstName(p) + ' has handed over the file' });
    state.events.push(p.name + ' no longer has the file on the house: somebody else decides about it now. ' + cap(pro(p).s) + ' judges nobody here any more, and what ' + pro(p).s + ' ' + verb(p, 'does', 'do') + ' with that is up to ' + pro(p).o + '.');
  }
  /* until which scene somebody is in no state to say yes: they have had too much to drink, or they are asleep. 'me' is the player's character */
  const isOut = (id) => (state.drunk[id] || 0) > state.world.scenes;
  function readAge(v) {
    if (isNum(num(v))) return clamp(Math.round(num(v)), 0, 200);
    const m = String(v == null ? '' : v).match(/\d{1,3}/);
    return m ? clamp(Number(m[0]), 0, 200) : 0;
  }
  function readPro(v, look) {
    const s = low(v);
    if (/^(she|her|f$|female|woman)/.test(s)) return 'she';
    if (/^(he|him|m$|male|man)/.test(s)) return 'he';
    if (/^(they|them|nb|non)/.test(s)) return 'they';
    const l = low(look), w = l.search(/\b(woman|female|lady)\b/), m = l.search(/\b(man|male|guy)\b/);
    return w >= 0 && (m < 0 || w < m) ? 'she' : m >= 0 ? 'he' : 'they';
  }
  function person(o, flags) {
    const lvl = (v, d) => clamp(isNum(num(v)) ? Math.round(num(v)) : d, 0, 5), body = typeof o.wear === 'string' ? { look: clip(o.look, LOOK_MAX), wear: str(o.wear, WEAR_MAX) } : splitLook(o.look);
    const p = { id: str(o.id, 24) || newId('p'), name: str(o.name, 40), note: str(o.note, 90), look: body.look, wear: body.wear, age: readAge(o.age), pro: PRO[o.pro] ? o.pro : readPro(o.pro, o.look),
      manner: str(o.manner, 160), want: str(o.want, 160), wont: str(o.wont, 160), trust: lvl(o.trust, 1), pull: lvl(o.pull, 0), why: str(o.why, 120),
      upT: num(o.upT) || 0, upP: num(o.upP) || 0, stepAt: isNum(num(o.stepAt)) ? num(o.stepAt) : -1, facts: [], cast: castBy(o.cast) ? o.cast : '', own: o.own ? 1 : 0, voice: str(o.voice, 60), lock: !!o.lock,
      /* mine: the player wrote this look. shown: how many pictures they have been in. called: the scene they last came looking for the player */
      mine: o.mine ? 1 : 0, shown: num(o.shown) | 0, called: num(o.called) | 0, arc: readArc(o.arc) };
    (Array.isArray(o.facts) ? o.facts : []).slice(0, 60).forEach((f) => {
      const t = str(typeof f === 'string' ? f : f && f.t, 160);
      if (t) p.facts.push({ id: str(f.id, 24) || newId('f'), t: t, by: f.by === 'you' ? 'you' : 'gm', pin: f.pin ? 1 : 0 });
    });
    const c = p.cast && castBy(p.cast);
    if (c && !p.mine) { p.look = c.look; p.wear = c.wear; }
    if (c) { p.name = c.name; p.age = c.age; p.pro = c.pro; p.manner = c.manner; p.want = wantAfter(c, p.arc); p.wont = c.wont; if (!p.note) p.note = c.note; }
    if (!c && readsYoung(p)) p.lock = true;
    /* two ages for one person: the lower one stands */
    if (!c && p.age && ageSaid(p.look)) { p.age = Math.min(p.age, ageSaid(p.look)); p.look = withAge(p.look, p.age); }
    p.pull = Math.min(p.pull, pullCap(p, flags));
    if (p.lock) { p.pull = 0; if (underage(p.look)) p.look = ''; if (underage(p.wear)) p.wear = ''; }
    return p;
  }
  /* whether someone from the cast is in Vantry yet. Imogen only arrives in week five */
  const isAbout = (c) => nowAt().week.n >= (c.from || 1);
  function fromCast(c) { return person({ name: c.name, cast: c.key, note: c.note, trust: c.start[0], pull: c.start[1] }); }

  /* Names that are words as well. Amber light and a dot of ink aren't Amber and Dot, so these count only with their capital, and not in
     front of a thing. "Amber lights the stove" and "Amber eyes the door" are still her */
  const WORD_NAME = /^(amber|dot|rose|will|mark|grace|hope|joy|faith|may|june|ivy|olive|violet|daisy|lily|ruby|hazel|dawn|art|frank|bill|jack|rob|pat|sue|drew|ray|grant|miles|penny|robin|heather|holly|iris|poppy|summer|angel|pearl|clay|dean|guy|chase|max|ginger|jade|sage|honey)$/i;
  const NOT_NAME = '(?!-(?:lit|tinted|coloured|colored)\\b|[\\s-]+(?:(?:lamp|street|fire|candle)-?lights?|(?:lights?|eyes)(?!\\s+(?:an?|the|it|up|you|him|her|them|your|his|their|one|two|another|every|each)\\b)|lamps?|glow|gold|glass(?:es)?|liquid|liqueur|beer|ale|whiske?y|rum|resin|beads?|bottles?|haze|warmth|flames?|dusk|sk(?:y|ies)|windows?|bulbs?|by dot)\\b)';
  /* a name as part of a pattern */
  const nameWord = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (WORD_NAME.test(w) ? NOT_NAME : '');
  /* typed: the player wrote it, and nobody types a capital on a phone. "a dot" is still only a dot */
  function mentions(text, p, typed) {
    const t = String(text || ''), has = (w, how, before) => new RegExp('(^|[^\\p{L}\\p{N}])' + (before || '') + nameWord(w) + '(?![\\p{L}\\p{N}])', how).test(t);
    return [...new Set([p.name, firstName(p)])].filter((w) => w.length > 2).some((w) => (!WORD_NAME.test(w) ? has(w, 'iu') : has(w, 'u') || (!!typed && has(low(w), 'u', '(?<!\\b(?:an?|the|of|in|like)\\s)'))));
  }
  function findPerson(name) {
    const n = low(name); if (!n) return null;
    const whole = state.contacts.find((p) => low(p.name) === n);
    if (whole) return whole;
    const first = state.contacts.filter((p) => low(firstName(p)) === n || low(p.name).indexOf(n + ' ') === 0 || n.indexOf(low(p.name) + ' ') === 0);
    return first.length === 1 ? first[0] : null;
  }
  const personById = (id) => state.contacts.find((p) => p.id === id) || null;
  function castNamed(name) {
    const n = low(name);
    return CAST.find((c) => low(c.name) === n || (n.split(/\s+/).length === 1 && low(firstName(c)) === n)) || null;
  }
  const bonded = (p) => !!(p.cast || p.own || p.trust >= 3 || p.pull >= 2 || p.facts.some((f) => f.pin || f.by === 'you'));
  function addPerson(p) {
    if (p.arc.since < 0) p.arc.since = state.world.scenes;
    state.contacts.push(p);
    /* make room by forgetting the least important stranger, never someone who matters */
    while (state.contacts.length > PEOPLE_CAP) { const i = state.contacts.findIndex((x) => !bonded(x)); if (i < 0) break; state.contacts.splice(i, 1); }
    return p;
  }

  const lowest = (a, b) => (a && b ? Math.min(a, b) : a || 0);
  /* what the game master reports about people */
  function meetPeople(list) {
    if (!Array.isArray(list)) return;
    list.slice(0, 4).forEach((c) => {
      if (!c || typeof c !== 'object') return;
      const name = str(c.name, 40); if (!name || low(name) === low(state.pc.name) || low(name) === low(firstName(state.pc))) return;
      const body = splitLook(c.look), given = { name: name, note: str(c.note, 90), look: body.look, wear: str(c.wears, WEAR_MAX) || body.wear, age: lowest(readAge(c.age), ageSaid(body.look)), pro: c.pronouns, manner: c.manner, want: c.wants, wont: c.wont };
      const old = findPerson(name), known = !old && castNamed(name);
      if (known) { if (isAbout(known)) addPerson(fromCast(known)); return; }
      if (!old) { addPerson(person(given)); return; }
      if (given.note) old.note = given.note;
      if (old.cast || old.own) return;
      /* it can add to a look, never change it */
      if (given.look && !old.mine && !underage(given.look)) old.look = fillLook(old.look, given.look);
      if (given.wear && !old.wear && !underage(given.wear)) old.wear = given.wear;
      if (!old.manner) old.manner = str(given.manner, 160);
      if (!old.want) old.want = str(given.want, 160);
      if (!old.wont) old.wont = str(given.wont, 160);
      /* an age on record can come down but never go up */
      if (given.age && (!old.age || given.age < old.age)) { old.age = given.age; old.look = withAge(old.look, old.age); }
      if (readsYoung(old) || underage(given.look) || underage(given.wear)) { old.lock = true; old.pull = 0; }
    });
  }
  /* someone from the cast who turns up in the story goes on the list even if the game master forgets to say so */
  function noticeCast(text) {
    CAST.forEach((c) => {
      if (!isAbout(c) || low(firstName(c)) === low(firstName(state.pc)) || state.contacts.some((p) => p.cast === c.key || low(firstName(p)) === low(firstName(c)))) return;
      if (mentions(text, c)) addPerson(fromCast(c));
    });
    const met = castBy(state.crossing); if (met && state.contacts.some((p) => p.cast === met.key)) state.crossing = '';
  }
  const PACE_GAP = { slow: 5, steady: 3, fast: 1 };
  function movePerson(p, m) {
    const now = state.world.scenes, gap = PACE_GAP[wants.pace] || 3, step = (v) => { const n = num(v); return isNum(n) ? Math.sign(n) : 0; };
    if (p.stepAt === now) return false;
    let t = step(m.trust), a = p.age < PARTNER_AGE ? 0 : step(m.pull);
    if (t > 0 && p.upT && now - p.upT < gap) t = 0;
    if (a > 0 && p.upP && now - p.upP < gap) a = 0;
    const trust = clamp(p.trust + t, 0, 5), pull = clamp(p.pull + a, 0, pullCap(p));
    if (trust === p.trust && pull === p.pull) return false;
    if (trust > p.trust) p.upT = Math.max(1, now);
    if (pull > p.pull) p.upP = Math.max(1, now);
    const what = pull !== p.pull ? 'pull' : 'trust';
    p.trust = trust; p.pull = pull; p.stepAt = now; p.why = str(m.why, 120).replace(/[.\s]+$/, '');
    state.log.push({ t: 'bond', who: p.id, text: what === 'pull' ? pullSays(p) : trustSays(p), why: p.why });
    return true;
  }
  function recall(p, text, by) {
    const t = str(text, 160); if (!t) return null;
    const same = p.facts.find((f) => low(f.t).replace(/[^\p{L}\p{N}]+/gu, '') === low(t).replace(/[^\p{L}\p{N}]+/gu, ''));
    if (same) { if (by === 'you') same.by = 'you'; return same; }
    const f = { id: newId('f'), t: t, by: by, pin: 0 };
    p.facts.push(f);
    /* only the game master's own unpinned notes are ever dropped */
    while (p.facts.filter((x) => x.by === 'gm' && !x.pin).length > FACT_CAP) p.facts.splice(p.facts.findIndex((x) => x.by === 'gm' && !x.pin), 1);
    return f;
  }
  const SAID_YOUNG = /\b(she|he|they|you|is|are)\b[^.;]{0,24}\b(under ?-?(18|age)|underage|1[0-7]|thirteen|fourteen|fifteen|sixteen|seventeen|a (minor|child|kid|teen|teenager|schoolgirl|schoolboy))\b/i;
  function applyPeople(list) {
    if (!Array.isArray(list)) return;
    list.slice(0, 4).forEach((m) => {
      const p = m && typeof m === 'object' ? findPerson(m.name) : null; if (!p) return;
      settleTurn(p, m.turn, m.why, movePerson(p, m));
      if (typeof m.remember !== 'string') return;
      if (!underage(m.remember)) recall(p, m.remember, 'gm');
      /* the story says they are under 18: that settles it for good */
      else if (!p.cast && SAID_YOUNG.test(m.remember)) { p.lock = true; p.pull = 0; }
    });
  }

  /* what the game master is told about people: whoever is here in full, everyone else in a line. Somebody an event is about to bring in counts as
     here for that, but not for the door (`arrived`): nobody can be alone with a person who hasn't walked in yet */
  function peopleHere(short, arrived) {
    const near = state.log.filter((e) => e.t === 'gm' || e.t === 'you').slice(-3), of = (t) => near.filter((e) => e.t === t).map((e) => e.text);
    const told = of('gm').concat(arrived ? [] : state.events).join('\n'), typed = of('you').concat(short || '').join('\n');
    return state.contacts.filter((p) => (state.scene && state.scene.who === p.id) || mentions(told, p) || mentions(typed, p, true));
  }
  function personFull(p) {
    const o = { name: p.name, pronouns: pro(p).s + '/' + pro(p).o }, lacks = p.cast || p.own || p.mine || p.lock ? [] : lookLacks(p.look, p.pro);
    if (p.age) o.age = p.age;
    if (p.note) o.who = p.note;
    if (p.look) o.look = p.look;
    if (lacks.length) o.look_lacks = lacks.join(', ');
    if (p.wear) o.usually_wears = p.wear;
    if (p.manner) o.manner = p.manner;
    if (p.want) o.wants = p.want;
    if (p.wont) o.wont = p.wont;
    o.with_the_character = standingFor(p) + (p.why ? ' Last change: ' + p.why + '.' : '');
    if (isOut(p.id)) o.for_now = 'Drunk or asleep. Until it has worn off nothing goes past flirting, whoever asks and whatever is said.';
    else if (canPartner(p) && p.trust >= 3 && p.pull >= 3) o.for_now = firstName(p) + ' has stopped circling. ' + cap(pro(p).s) + ' ' + verb(p, 'starts', 'start') + ' things, ' + verb(p, 'says', 'say') + ' plainly what ' + pro(p).s + ' ' + verb(p, 'wants', 'want') + ', and ' + verb(p, 'comes', 'come') + ' looking. ' + cap(pro(p).s) + ' still ' + verb(p, 'has', 'have') + ' moods, a day of ' + pro(p).p + ' own and a line ' + pro(p).s + ' ' + verb(p, 'holds', 'hold') + ', and “not yet” is an answer.';
    arcFor(p, o);
    if (p.facts.length) o.remembers = p.facts.map((f) => f.t);
    return JSON.stringify(o);
  }
  function personLine(p) {
    const pins = p.facts.filter((f) => f.pin).map((f) => f.t);
    return '- ' + p.name + (p.age ? ', ' + p.age : '') + ', ' + pro(p).s + '. ' + [p.note, p.look, standingFor(p), p.arc.on && nextTurn(p) ? 'Going on in ' + pro(p).p + ' life now: ' + nextTurn(p).name : ''].concat(pins).filter(Boolean).map((t) => t.replace(/[.\s]+$/, '')).join('. ') + '.';
  }
  function peopleBlock(short) {
    const here = peopleHere(short), rest = state.contacts.filter((p) => here.indexOf(p) < 0);
    return (here.length ? '\n[PEOPLE HERE] in full\n' + here.map(personFull).join('\n') : '') + (rest.length ? '\n[PEOPLE KNOWN] elsewhere\n' + rest.map(personLine).join('\n') : '');
  }
  /* everyone in the cast in a line each, and first of all who is off limits and why */
  const OFF_LIMITS = {
    never: (c) => c.name + ' is off limits, always. She keeps the door and the kettle, everyone is fond of her, and nothing romantic or sexual ever involves her.',
    file: (c) => c.name + ' is off limits while the file on the house is hers. She may be tempted, and she never acts on it, whoever asks. The app says when the file has gone.'
  };
  function castLines() {
    return CAST.filter((c) => !freeTo({ cast: c.key })).map((c) => '- ' + OFF_LIMITS[c.partner](c)).concat(CAST.map((c) => {
      const p = state.contacts.find((x) => x.cast === c.key) || c;
      return '- ' + c.name + ', ' + c.age + ', ' + c.pro + '. ' + c.note + '. ' + (isAbout(c) ? '' : 'Not in Vantry before week ' + c.from + ': until then nobody has met her. ') + c.manner + ' Wants: ' + p.want + ' ' + c.wont + ' Looks: ' + p.look + '. Usually in ' + p.wear + '.';
    })).join('\n');
  }
  /* before someone is drawn, or is alone with the player, nothing about them is left open */
  function settleLook(p) { if (p.lock || p.cast) return; const whole = settledLook(p.look, p.pro, p.name); if (whole !== p.look) p.look = whole; }

  /* someone who cares about the player comes looking for them now and then */
  function comeLooking() {
    const w = state.world;
    if (state.scene || w.scenes - (state.lastCall || 0) < 5) return;
    const near = peopleHere('');
    const p = state.contacts.filter((x) => near.indexOf(x) < 0 && !isOut(x.id) && x.trust + x.pull >= 3).sort((a, b) => (b.trust + b.pull - a.trust - a.pull) || ((a.called || 0) - (b.called || 0)))[0];
    if (!p) return;
    state.lastCall = w.scenes; p.called = w.scenes;
    state.events.push(p.name + ' has a reason of ' + pro(p).p + ' own to find the character soon' + (p.want ? ' (wants: ' + p.want.replace(/[.\s]+$/, '') + ')' : '') + '. Let ' + pro(p).o + ' act on it in the next scene or two, in ' + pro(p).p + ' own manner. ' + cap(pro(p).s) + ' may ask for something, bring something, or be angry.');
  }
