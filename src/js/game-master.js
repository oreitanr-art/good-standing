  function contextBlock(short) {
    const pc = state.pc, w = state.world;
    const sheet = { name: pc.name, origin: pc.originName, calling: pc.callingName, perk: pc.perk, stats: pc.stats,
      hull: pc.hull + '/' + pc.hullMax, salt: pc.salt + '/6', heat: pc.heat + '/5', scrip: pc.scrip,
      gear: pc.gear, conditions: pc.conditions, marks: pc.marks };
    if (pc.picLook) sheet.look = pc.picLook;
    if (pc.wear) sheet.usual_clothes = pc.wear;
    const scene = { district: w.district, place: w.place, tide: tideSentence(), job: state.job || 'none yet' };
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
    return talk(rulesText(), turns, say + '\n' + short + noteLine() + '\n(Reply as the game master: prose first, then a line with [[STATE]], then one JSON object. In "shot", people on record go by name, without their looks.)');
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
  const IN_BLOCK = ['check', 'suggestions', 'people', 'private', 'picture', 'chronicle'], IN_STATE = ['hull', 'salt', 'heat', 'scrip', 'gear_add', 'gear_remove', 'conditions_add', 'conditions_remove', 'marks_add', 'contacts_add', 'location', 'job'];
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
    let kind = ['plain', 'tech', 'tide'].indexOf(low(c.kind)) >= 0 ? low(c.kind) : 'plain';
    if (stat === 'draw') kind = 'tide';
    const risk = RISK.hasOwnProperty(low(c.risk)) ? low(c.risk) : 'standard';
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
  function applyState(s) {
    const crossed = { hull0: false, salt3: false, salt6: false };
    if (!s || typeof s !== 'object') return crossed;
    const pc = state.pc, w = state.world, before = { hull: pc.hull, salt: pc.salt };
    const hull = num(s.hull), salt = num(s.salt), heat = num(s.heat), scrip = num(s.scrip);
    if (isNum(hull)) pc.hull = clamp(pc.hull + clamp(Math.round(hull), -4, 4), 0, pc.hullMax);
    if (isNum(salt)) pc.salt = clamp(pc.salt + clamp(Math.round(salt), -3, 3), 0, 6);
    if (isNum(heat)) pc.heat = clamp(pc.heat + clamp(Math.round(heat), -5, 5), 0, 5);
    if (isNum(scrip)) pc.scrip = clamp(pc.scrip + Math.round(scrip), 0, 999999);
    addAll(pc.gear, s.gear_add, 60, 14); removeAll(pc.gear, s.gear_remove);
    addAll(pc.conditions, s.conditions_add, 40, 8); removeAll(pc.conditions, s.conditions_remove);
    addAll(pc.marks, s.marks_add, 140, 6);
    meetPeople(s.contacts_add);
    if (s.location && typeof s.location === 'object') {
      const d = low(s.location.district).replace(/^the\s+/, ''); if (DISTRICTS[d]) w.district = d;
      const p = str(s.location.place, 48); if (p) w.place = p;
    }
    if (s.job && typeof s.job === 'object') {
      const title = str(s.job.title, 60), obj = str(s.job.objective, 170);
      const raw = low(s.job.status);
      const st = /^(done|complete|completed|closed|success|paid)$/.test(raw) ? 'done' : /^(failed|fail|blown|lost|abandoned)$/.test(raw) ? 'failed' : 'active';
      if (st === 'active') {
        state.job = { title: title || (state.job && state.job.title) || 'Salvage', objective: obj || (state.job && state.job.objective) || '' };
      } else {
        const t = title || (state.job && state.job.title);
        if (t) { state.jobsDone.unshift({ title: t, status: st }); state.jobsDone = state.jobsDone.slice(0, 12); state.log.push({ t: 'sys', text: (st === 'done' ? 'Docket closed: ' : 'Docket blown: ') + t }); Sound.play('stamp'); }
        state.job = null;
      }
    }
    crossed.hull0 = before.hull > 0 && pc.hull === 0;
    crossed.salt3 = before.salt < 3 && pc.salt >= 3;
    crossed.salt6 = before.salt < 6 && pc.salt >= 6;
    return crossed;
  }

  /* everything in a reply the player will read */
  function readable(r) {
    const d = r.data, bits = [r.narration], add = (v) => { if (typeof v === 'string') bits.push(v); };
    if (Array.isArray(d.suggestions)) d.suggestions.forEach(add);
    add(d.chronicle);
    if (Array.isArray(d.people)) d.people.forEach((m) => { if (m) { add(m.why); add(m.remember); } });
    return bits.filter(Boolean).join('\n');
  }
  const MOVE = /^\[(PLAYER|PACE|CONTINUE|PRIVATE)\] /;
  /* one request and its answer. `again` is the set of takes when this is another take of the last answer, `second` the story model
     that writes it when it isn't the usual one */
  async function runTurn(short, again, second) {
    if (busy) return;
    const close = !!state.scene, before = again ? again.before : freeze(), line = /^\[PLAYER\] /.test(short) ? short.slice(9) : '', writer = second || textModel(close);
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
        const guard = watchReply(close, line, signal, show, (v) => { halted = v; mine.abort(); }, earlier);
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
    const old = { down: state.flags.down, claimed: state.flags.claimed };
    const crossed = applyState(data.state);
    const met = after && personById((state.log.filter((e) => e.t === 'door').pop() || {}).who), newest = () => (met.facts[met.facts.length - 1] || {}).id, had = met && newest();
    applyPeople(data.people);
    /* whoever it was never forgets a private scene, even if the game master leaves it out */
    if (met && newest() === had) recall(met, 'You have been alone together', 'gm');
    const willing = findPerson(str(data.private, 40));
    if (willing && canPartner(willing)) state.offer = willing.id;
    if (old.down) { if (pc.hull <= 0) pc.hull = Math.min(3, pc.hullMax); state.flags.down = false; }
    if (old.claimed) { if (pc.salt >= 6) pc.salt = 3; state.flags.claimed = false; }
    if (crossed.hull0) {
      state.flags.down = true;
      state.log.push({ t: 'sys', text: 'Hull at zero. You are going under' });
      state.events.push('Hull is 0: the character goes under and is out of the scene. Narrate a hard setback (robbed, taken, patched up on credit, hours lost), wake them somewhere new, and restore some hull with "hull": 3.');
    }
    if (crossed.salt6) {
      state.flags.claimed = true;
      state.log.push({ t: 'sys', text: 'Salt at six. The Tide has a claim on you' });
      state.events.push('Salt reached 6, the maximum: the Tide has a claim on the character. Give them a second, heavier Mark with "marks_add" (a real boon with a visible, lasting cost), then lower salt with "salt": -3.');
    } else if (crossed.salt3) {
      state.log.push({ t: 'sys', text: 'Salt at three. You are Marked' });
      state.events.push('Salt reached 3: the character is Marked. Describe a permanent tide-change (a small boon with a visible cost) and add it with "marks_add".');
    }
    state.suggestions = Array.isArray(data.suggestions) ? data.suggestions.map((x) => str(x, 64)).filter(Boolean).slice(0, 3) : [];
    /* nothing that happened in private is ever turned into a picture */
    if (entry && !after) {
      const q = data.picture && typeof data.picture === 'object' ? data.picture : {};
      let before = null;
      for (let i = state.log.length - 1; i >= 0 && before === null; i--) { const e = state.log[i]; if (e !== entry && e.t === 'gm' && e.pic) before = e.pic.place; }
      entry.pic = { shot: nameThem(str(q.shot, 600) || str(narration, 300), q.who), frame: frameName(q.frame), adult: q.adult === true || low(q.adult) === 'true', place: state.world.place };
      const mode = state.settings.pics;
      if (mode === 'all' || (mode === 'places' && before !== entry.pic.place)) { if (held) entry.due = 1; else drawScene(entry); }
    }
    state.world.scenes++;
    if (state.world.scenes % 3 === 0) turnTide();
    if (after || !startTurn()) comeLooking();
    return entry;
  }

