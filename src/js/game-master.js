  function contextBlock(short) {
    const pc = state.pc, w = state.world;
    const sheet = { name: pc.name, origin: pc.originName, calling: pc.callingName, perk: pc.perk, stats: pc.stats,
      energy: pc.energy + '/' + pc.energyMax, rumour: pc.rumour + '/' + RUMOUR_MAX, scrutiny: pc.scrutiny + '/' + SCRUTINY_MAX, cash: pc.cash, gear: pc.gear, conditions: pc.conditions };
    if (pc.picLook) sheet.look = pc.picLook;
    if (pc.wear) sheet.usual_clothes = pc.wear;
    const scene = { place: w.place, spot: w.spot, clock: clockSentence(), in_force: clausesNow(), job: state.job || 'none yet' }, week = weekOn();
    if (week) scene.this_week = week;
    const gone = state.contacts.filter((p) => isOut(p.id)).map((p) => p.name).concat(isOut('me') ? 'the protagonist' : []);
    if (gone.length) scene.drunk_or_asleep = listed(gone) + '. Until it has worn off nothing goes past flirting for any of them.';
    let out = '[SHEET] ' + JSON.stringify(sheet) + '\n[SCENE] ' + JSON.stringify(scene) + peopleBlock(short);
    return out + recordBlock() + wantsBlock(false);
  }
  const noteLine = () => (state.note ? '\n[NOTE] ' + state.note : '');
  /* one conversation in the shape every model accepts: system first, then player and game master in turn */
  function talk(system, turns, say) {
    const out = [];
    turns.concat([{ role: 'user', content: say }]).forEach((t) => {
      const l = out[out.length - 1];
      if (!t.content || (!l && t.role !== 'user')) return;
      if (l && l.role === t.role) l.content += '\n' + t.content; else out.push({ role: t.role, content: t.content });
    });
    return [{ role: 'system', content: system }].concat(out);
  }
  function gmMessages(short) {
    const turns = state.turns.filter((t) => !t.priv).map((t) => (t.role === 'assistant' ? { role: t.role, content: tidy(t.content) } : t));
    let say = contextBlock(short);
    /* the story only hears what was said in private when it picks up straight afterwards. It gets that as something to read: given as
       replies of its own, the game master copies their shape and leaves its data out */
    const own = /^\[AFTER\]/.test(short) ? state.turns.filter((t) => t.priv && (t.role === 'assistant' || /^\[PLAYER\]/.test(t.content))).slice(-10) : [];
    if (own.length) say += '\n[IN PRIVATE] the end of it, for you to know and never to retell\n' + own.map((t) => (t.role === 'assistant' ? parseReply(t.content).narration : t.content)).join('\n\n');
    if (state.events.length) say += '\n' + state.events.map((e) => '[EVENT] ' + e).join('\n');
    const size = /^\[START\]/.test(short) ? LENGTHS.start : LENGTHS.move;
    return talk(rulesText(), turns, say + '\n' + short + noteLine() + '\n(Reply as the game master: ' + size + ' words of prose first, however long your earlier replies were, then a line with [[STATE]], then one JSON object. In "shot", people on record go by name, without their looks.)');
  }
  function trimTurns() {
    const plain = state.turns.filter((t) => !t.priv);
    if (plain.length > HIST_MAX) state.turns = state.turns.slice(state.turns.indexOf(plain[plain.length - HIST]));
  }

  const DELIM = '[[STATE]]';
  function visiblePart(text) {
    const i = text.indexOf(DELIM);
    if (i >= 0) return text.slice(0, i).trimEnd();
    for (let k = Math.min(DELIM.length - 1, text.length); k > 0; k--) {
      if (text.endsWith(DELIM.slice(0, k))) return text.slice(0, text.length - k).trimEnd();
    }
    const j = text.search(/\n\s*(```\w*\s*)?\{\s*"(check|suggestions|state|people|private|picture|chronicle|location)"/);
    return j >= 0 ? text.slice(0, j).trimEnd() : text;
  }
  /* What follows [[STATE]]. A game master sometimes writes it in two pieces, puts the place outside "state" or leaves a comma too
     many. Everything readable is used: a later piece wins, but nothing empty ever replaces something full */
  const IN_BLOCK = ['check', 'suggestions', 'people', 'private', 'picture', 'chronicle'], IN_STATE = ['energy', 'rumour', 'scrutiny', 'cash', 'gear_add', 'gear_remove', 'conditions_add', 'conditions_remove', 'contacts_add', 'location', 'job', 'drunk', 'week_done'];
  function readBlock(tail) {
    const out = {}, full = (v) => v != null && v !== '' && (typeof v !== 'object' || Object.keys(v).length > 0);
    const put = (to, from, keys) => keys.forEach((k) => { if (Object.prototype.hasOwnProperty.call(from, k) && (!(k in to) || full(from[k]))) to[k] = from[k]; });
    const take = (t) => {
      let v = null;
      for (const fix of [t, t.replace(/[\n\r\t]+/g, ' ').replace(/,\s*([}\]])/g, '$1')]) { try { v = JSON.parse(fix); break; } catch (e) { /* try it mended */ } }
      if (!v) return;
      put(out, v, IN_BLOCK);
      const st = out.state || {}; put(st, v, IN_STATE);
      if (v.state && typeof v.state === 'object') put(st, v.state, IN_STATE);
      if (Object.keys(st).length || v.state) out.state = st;
    };
    let depth = 0, from = 0, quoted = false;
    for (let i = 0; i < tail.length; i++) {
      const c = tail[i];
      if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; }
      else if (c === '"') quoted = depth > 0;
      else if (c === '{') { if (!depth++) from = i; }
      else if (c === '}' && depth && !--depth) take(tail.slice(from, i + 1));
    }
    return out;
  }
  /* a game master copies its own earlier replies, slips included, so they always go back to it in the right shape. One that came
     without its data goes back as prose only: an empty block would be copied too */
  function tidy(content) {
    const r = parseReply(content), pic = r.data.picture;
    /* nor does a wrong skin colour in an old picture text get a second chance */
    if (pic && typeof pic.shot === 'string') pic.shot = unlook(pic.shot);
    return r.narration.slice(0, 3000) + (Object.keys(r.data).length ? '\n' + DELIM + '\n' + JSON.stringify(Object.assign({ check: null, suggestions: [], state: {}, people: [], private: '', picture: {}, chronicle: '' }, r.data)) : '');
  }
  function parseReply(raw) {
    let narration = raw, tail = '', data = {};
    const m = raw.match(/\[\[\s*STATE\s*\]\]/i);
    if (m) { narration = raw.slice(0, m.index); tail = raw.slice(m.index + m[0].length); }
    else {
      const j = raw.search(/\n\s*\{[\s\S]*"(check|suggestions|state|people|chronicle)"/);
      if (j >= 0) { narration = raw.slice(0, j); tail = raw.slice(j); }
    }
    if (tail) data = readBlock(tail);
    narration = narration.replace(/\*\*/g, '').replace(/^\s*```\w*\s*/, '').replace(/```\s*$/, '').trim();
    return { narration: narration, data: data };
  }
  function normCheck(c) {
    if (!c || typeof c !== 'object') return null;
    const stat = low(c.stat);
    if (STATS.indexOf(stat) < 0) return null;
    const kind = ['mischief', 'focus'].indexOf(low(c.kind)) >= 0 ? low(c.kind) : 'plain', risk = RISK.hasOwnProperty(low(c.risk)) ? low(c.risk) : 'standard';
    const b = num(c.bonus);
    const bonus = clamp(Math.round(isNum(b) ? b : 0), -1, 1);
    return { stat: stat, kind: kind, risk: risk, bonus: bonus, label: str(c.label, 80) || 'Take the risk' };
  }

  function addAll(list, items, maxLen, maxCount) {
    if (!Array.isArray(items)) return;
    items.slice(0, 6).forEach((it) => {
      const s = str(it, maxLen);
      if (s && !list.some((x) => x.toLowerCase() === s.toLowerCase())) list.push(s);
    });
    if (list.length > maxCount) list.splice(0, list.length - maxCount);
  }
  function removeAll(list, items) {
    if (!Array.isArray(items)) return;
    items.slice(0, 6).forEach((it) => {
      const s = str(it, 80).toLowerCase(); if (!s) return;
      let i = list.findIndex((x) => x.toLowerCase() === s);
      if (i < 0) i = list.findIndex((x) => x.toLowerCase().indexOf(s) >= 0 || s.indexOf(x.toLowerCase()) >= 0);
      if (i >= 0) list.splice(i, 1);
    });
  }
  /* energy spent, or given back when it is less than nothing. Says whether that was the last of it */
  function tire(n) {
    const pc = state.pc, had = pc.energy, week = nowAt().week.n;
    pc.energy = clamp(had - n, 0, pc.energyMax);
    /* someone who came back late has been worse: once a week they stop at one */
    if (had > 0 && !pc.energy && pc.origin === 'late' && state.flags.spared !== week) { pc.energy = 1; state.flags.spared = week; }
    return had > 0 && !pc.energy;
  }
  function fallAsleep() {
    state.flags.down = true;
    state.log.push({ t: 'sys', text: 'Out of energy. You’re asleep before you decide to be' });
    state.events.push('Energy is 0: the character falls asleep where they are and misses the next few hours. Nothing is done to them and nobody takes advantage: somebody puts a blanket over them. Wake them later, somewhere safe, let whoever is there tell them what they missed, with some relish, and give some energy back with "energy": 3.');
  }
  /* What a reply says has changed. The numbers move by at most a few steps at a time, a place has to be one of the house's own, and names
     have to be on record. Says whether the character has just run out of energy */
  function applyState(s) {
    if (!s || typeof s !== 'object') return false;
    const pc = state.pc, w = state.world, had = pc.energy, moved = (v, most) => { const n = num(v); return isNum(n) ? clamp(Math.round(n), -most, most) : 0; };
    tire(-moved(s.energy, 3));
    pc.rumour = clamp(pc.rumour + moved(s.rumour, 3), 0, RUMOUR_MAX);
    pc.scrutiny = clamp(pc.scrutiny + moved(s.scrutiny, 3), 0, SCRUTINY_MAX);
    pc.cash = clamp(pc.cash + moved(s.cash, 999999), 0, 999999);
    addAll(pc.gear, s.gear_add, 60, 14); removeAll(pc.gear, s.gear_remove);
    addAll(pc.conditions, s.conditions_add, 40, 8); removeAll(pc.conditions, s.conditions_remove);
    meetPeople(s.contacts_add);
    if (s.location && typeof s.location === 'object') {
      const at = placeKey(s.location.place), spot = str(s.location.spot, 48);
      if (at) { if (spot || at !== w.place) w.spot = spot || PLACES[at].name; w.place = at; }
      /* a place nobody has heard of changes nothing. A new corner of the same place does */
      else if (!s.location.place && spot) w.spot = spot;
    }
    (Array.isArray(s.drunk) ? s.drunk : [s.drunk]).slice(0, 6).forEach((n) => {
      const t = low(n), who = !t ? '' : /\bprotagonist\b|^(the )?(player( character)?|character|you|me)$/.test(t) || t === low(pc.name) || t === low(firstName(pc)) ? 'me' : (findPerson(n) || {}).id;
      if (who) state.drunk[who] = w.scenes + DRUNK_FOR;
    });
    if (s.week_done === true) state.flags.weekDone = nowAt().over ? state.flags.weekDone : nowAt().week.n;
    if (s.job && typeof s.job === 'object') {
      const title = str(s.job.title, 60), obj = str(s.job.objective, 170);
      const raw = low(s.job.status);
      const st = /^(done|complete|completed|closed|success|paid)$/.test(raw) ? 'done' : /^(failed|fail|blown|lost|abandoned)$/.test(raw) ? 'failed' : 'active';
      if (st === 'active') {
        state.job = { title: title || (state.job && state.job.title) || 'Something to do', objective: obj || (state.job && state.job.objective) || '' };
      } else {
        const t = title || (state.job && state.job.title);
        if (t) { state.jobsDone.unshift({ title: t, status: st }); state.jobsDone = state.jobsDone.slice(0, 12); state.log.push({ t: 'sys', text: (st === 'done' ? 'Done: ' : 'Fell through: ') + t }); Sound.play('stamp'); }
        state.job = null;
      }
    }
    return had > 0 && !pc.energy;
  }

  /* everything in a reply the player will read */
  function readable(r) {
    const d = r.data, bits = [r.narration], add = (v) => { if (typeof v === 'string') bits.push(v); };
    if (Array.isArray(d.suggestions)) d.suggestions.forEach(add);
    add(d.chronicle);
    if (Array.isArray(d.people)) d.people.forEach((m) => { if (m) { add(m.why); add(m.remember); } });
    return bits.filter(Boolean).join('\n');
  }
  const MOVE = /^\[(PLAYER|PACE|CONTINUE|PRIVATE|DARE|CHORE)\] /;
  /* one request and its answer. `again` is the set of takes when this is another take of the last answer, `second` the story model
     that writes it when it isn't the usual one */
  async function runTurn(short, again, second) {
    if (busy) return;
    const close = !!state.scene, before = again ? again.before : freeze(), line = /^\[PLAYER\] /.test(short) ? short.slice(9) : '', dare = /^\[DARE\] /.test(short), writer = second || textModel(close);
    busy = true; redoing = !!again; faultMsg = toolNote = closeNote = lifeNote = rival = ''; userScrolled = false;
    ctl = new AbortController();
    state.lastRequest = short;
    if (!again) save();
    render();
    const wait = el('p', 'wait', second ? modelName(second) + ' is writing' : close ? '' : 'The game master is writing');
    if (!wait.textContent) wait.setAttribute('aria-label', 'Writing');
    const bubble = el('div', 'gm live'); bubble.dir = 'auto'; bubble.hidden = true;
    const show = (t) => { bubble.hidden = false; prose(bubble, t); if (!userScrolled) anchorScroll(); };
    let host = logEl;
    if (second) { const pair = pairView(second); logEl.append(pair); host = pair.lastChild; anchorAt(host); }
    host.append(bubble, wait); anchorScroll();
    const evCount = state.events.length;
    let parsed = null, raw = '', bad = null, earlier = saidBefore(close, again), crossings = 0;
    try {
      const messages = close ? sceneMessages(short) : gmMessages(short), last = messages[messages.length - 1];
      for (;;) {
        const mine = ctl, signal = mine.signal;
        let halted = null;
        const guard = watchReply(close, line || (dare ? short.slice(7).split('\n')[0] : ''), signal, show, (v) => { halted = v; mine.abort(); }, earlier);
        const sent = bad ? messages.slice(0, -1).concat([{ role: 'user', content: last.content + fixLine(bad) }]) : messages;
        try {
          raw = await chat(sent, { signal: signal, close: close, model: writer, onText: (u) => {
            if (halted || signal.aborted) return;
            halted = guard.stream(visiblePart(u.text));
            if (halted) mine.abort(); else wait.hidden = !bubble.hidden && !guard.holding();
          } });
        } catch (e) { if (!halted) throw e; }
        if (!halted) {
          parsed = parseReply(raw);
          if (close) parsed.data = {};
          if (!parsed.narration && !normCheck(parsed.data.check)) throw { code: 'empty_completion' };
          const pic = parsed.data.picture;
          halted = await guard.final(readable(parsed), !!pic && (pic.adult === true || low(pic.adult) === 'true'));
        }
        if (!halted) break;
        /* thrown away: nothing of it is shown or kept, and the game master is told why */
        bad = halted; bubble.hidden = true; bubble.textContent = ''; wait.hidden = false;
        if (bad.code === 'echo') earlier = null;
        else if (++crossings > 2) throw { code: bad.what === 'unknown' ? 'unclear' : bad.code };
        ctl = new AbortController();
      }
      state.events.splice(0, evCount);
      const said = { role: 'assistant', content: raw.slice(0, 4000) }, asked = { role: 'user', content: short };
      if (close) said.priv = asked.priv = 1; else state.turns = state.turns.filter((t) => !t.priv);
      state.turns.push(asked, said); trimTurns();
      state.lastRequest = null;
      const entry = close ? settlePrivate(parsed.narration) : settle(parsed.narration, parsed.data, /^\[AFTER\]/.test(short), !!second);
      if (entry) said.id = entry.id;
      if (dare) payDare();
      if (again) takes = again; else takes = { before: before, req: short, list: [], by: [], at: 0, pair: null, offer: '' };
      takes.list.push(freeze()); takes.by.push(writer);
      /* the story stays as it was until the player keeps the second one */
      if (second) { takes.pair = [takes.at, takes.list.length - 1]; restore(takes.list[takes.at]); } else takes.at = takes.list.length - 1;
    } catch (e) {
      const code = e && e.code && ERR[e.code] ? e.code : 'upstream_error';
      const msg = ERR[code] + (e && e.detail && (code === 'bad_request' || code === 'upstream_error') ? ' Venice said: ' + e.detail : '');
      if (again) { restore(again.list[again.at]); takes = again; takes.pair = null; if (code !== 'cancelled') toolNote = (second ? modelName(second) + ' didn’t get this one done, so your reply stands. ' : '') + msg; }
      else if (code === 'cancelled' && MOVE.test(short) && past.length) {
        const m = past.pop(); restore(m.was); takes = m.takes;
        if (m.text && !leaving) { $('act').value = m.text; growInput(); }
      } else if (code === 'cancelled' && line) {
        const you = state.log[state.log.length - 1];
        if (you && you.t === 'you') { state.log.pop(); $('act').value = you.text; }
        state.lastRequest = null;
      } else faultMsg = msg;
    } finally {
      busy = redoing = false; ctl = null;
      save(); render();
      if (leaving) { leaving = false; cutAway(); }
      else {
        taleDue();
        if (!state.lastRequest && state.settings.read && !second) Voice.readLast();
        if (!state.lastRequest && !state.pending && !second && tab === 'story' && !window.matchMedia('(pointer: coarse)').matches) $('act').focus();
      }
    }
  }
  function settlePrivate(narration) {
    const entry = { t: 'gm', text: narration, id: ++state.seq, priv: 1 };
    state.log.push(entry); state.scene.beats++;
    return entry;
  }

  /* held: a second model's reply, which isn't drawn before the player keeps it */
  function settle(narration, data, after, held) {
    const pc = state.pc;
    let entry = null;
    if (narration) { entry = { t: 'gm', text: narration, id: ++state.seq }; state.log.push(entry); noticeCast(narration); }
    const chron = str(data.chronicle, 220);
    if (chron) { state.chronicle.push(chron); state.lines++; if (state.chronicle.length > 60) state.chronicle.splice(0, state.chronicle.length - 60); }
    const chk = normCheck(data.check);
    state.offer = '';
    if (chk && !after) { state.pending = chk; state.suggestions = []; return entry; }
    const down = state.flags.down, spent = applyState(data.state);
    const met = after && personById((state.log.filter((e) => e.t === 'door').pop() || {}).who), newest = () => (met.facts[met.facts.length - 1] || {}).id, had = met && newest();
    applyPeople(data.people);
    /* whoever it was never forgets a private scene, even if the game master leaves it out */
    if (met && newest() === had) recall(met, 'You have been alone together', 'gm');
    const willing = findPerson(str(data.private, 40));
    if (willing && canPartner(willing) && !isOut(willing.id) && !isOut('me')) state.offer = willing.id;
    /* the reply after a crash is the one that wakes them */
    if (down) { if (!pc.energy) pc.energy = Math.min(3, pc.energyMax); state.flags.down = false; }
    if (spent) fallAsleep();
    state.suggestions = Array.isArray(data.suggestions) ? data.suggestions.map((x) => str(x, 64)).filter(Boolean).slice(0, 3) : [];
    /* nothing that happened in private is ever turned into a picture */
    if (entry && !after) {
      const q = data.picture && typeof data.picture === 'object' ? data.picture : {};
      let before = null;
      for (let i = state.log.length - 1; i >= 0 && before === null; i--) { const e = state.log[i]; if (e !== entry && e.t === 'gm' && e.pic) before = e.pic.place; }
      entry.pic = { shot: nameThem(str(q.shot, 600) || str(narration, 300), q.who), frame: frameName(q.frame), adult: q.adult === true || low(q.adult) === 'true', place: state.world.spot };
      const mode = state.settings.pics;
      if (mode === 'all' || (mode === 'places' && before !== entry.pic.place)) { if (held) entry.due = 1; else drawScene(entry); }
    }
    if (!passScene(spent) && (after || !startTurn())) comeLooking();
    return entry;
  }

