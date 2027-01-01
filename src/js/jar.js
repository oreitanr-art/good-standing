  /* ---------- the Dare Jar ----------
     It stands in the common room. A dare is drawn to fit the week and the tone. One that involves somebody needs that person's own yes first:
     the player picks who, the game master answers for them alone, and anything but a clear yes is a no. A no costs nobody anything. Passing
     costs a chore, which is the next move. What a dare pays is paid by the app, never by a reply. */
  const JAR_BOLD = { standard: 1, mature: 2, explicit: 3 }, JAR_REST = 5, JAR_CASH = 10, JAR_OWN = 40, DARE_MAX = 160;
  const PAYS = { cash: 'Pays ' + JAR_CASH + ' in cash', rumour: 'Gets you talked about: Rumour +1', fact: 'Gets you something true about them' };
  /* open: the lid is off. asking: whom. answer: what somebody said to the dare on the table. None of it is saved: a yes is good for that moment only */
  const jarNow = { open: false, writing: false, asking: '', reading: false, note: '', answer: null, draft: '' };
  const jarBusy = () => !!jarNow.asking || jarNow.reading;
  function jarReset() { Object.assign(jarNow, { open: false, writing: false, asking: '', reading: false, note: '', answer: null, draft: '' }); }

  const ownDare = (v) => ({ id: v.id, text: v.text, with: v.with ? 1 : 0, close: v.with ? 1 : 0, bold: within(v.bold, 0, 3, 1), from: 1, pays: 'rumour', own: 1 });
  /* from a save: a dare the lists would stop today is not read in, and one that came without a mark involves somebody */
  function readJar(jar, clean, here) {
    const own = clean(jar.own, JAR_OWN).filter((d) => typeof d.id === 'string' && /^own[\w-]{1,40}$/.test(d.id) && str(d.text, DARE_MAX)).map((d) => ownDare({ id: d.id, text: str(d.text, DARE_MAX), with: d.with !== 0 && d.with !== false, bold: d.bold }));
    const on = jar.on && typeof jar.on === 'object' ? jar.on.id : jar.on, due = jar.due && typeof jar.due === 'object' ? jar.due : null;
    return { drawn: clean(jar.drawn, 60).filter((id) => typeof id === 'string'), own: own, on: DARES.concat(own).some((d) => d.id === on) ? on : null,
      due: due && PAYS[due.pays] ? { pays: due.pays, who: here(due.who) ? due.who : '', fact: underage(due.fact) ? '' : str(due.fact, 160) } : null, chores: within(jar.chores, 0, 9999, 0) };
  }
  const dareOn = () => DARES.concat(state.jar.own).find((d) => d.id === state.jar.on) || null;
  /* somebody who is here, awake, sober and grown up. A romantic dare needs somebody who could be a partner, and one the player wrote counts as that */
  const canDare = (p, d) => !isOut(p.id) && !p.lock && p.age >= PARTNER_AGE && !readsYoung(p) && (!d.who || p.cast === d.who) && (!d.close || canPartner(p));
  const jarPeople = (d) => peopleHere('', true).filter((p) => canDare(p, d));
  const jarCalm = () => !!state.pc && state.phase === 'play' && !state.scene && !state.pending && !state.lastRequest;
  /* the Jar can be used here and now. A dare on the table waits for its answer only then: anywhere else it keeps, and holds nobody up */
  const jarNear = () => state.world.place === 'common' && !isOut('me') && !state.flags.down, jarWaits = () => !!state.jar.on && jarNear();
  const jarHere = () => jarCalm() && !busy && jarNear();
  const jarShows = () => jarCalm() && jarNear() && (!!state.jar.on || jarNow.open) && (!busy || jarBusy());

  /* what can come out right now */
  function jarPool() {
    const bold = JAR_BOLD[state.settings.tone] || 1, rest = state.jar.drawn.slice(-JAR_REST);
    return daresFor(nowAt().week.n, bold).concat(state.jar.own.filter((d) => d.bold <= bold)).filter((d) => rest.indexOf(d.id) < 0 && !neverHit(d.text, true) && (!d.with || jarPeople(d).length > 0));
  }
  function putOut(d) { jarReset(); jarNow.open = true; state.jar.on = d.id; state.jar.drawn = state.jar.drawn.concat(d.id).slice(-60); Sound.play('settle'); save(); render(); }
  function openJar() { if (!jarHere()) return; jarReset(); jarNow.open = true; render(); }
  function closeJar() { if (busy) return; jarReset(); render(); }
  /* only an empty table, or one on which somebody said no, lets another dare be drawn for nothing */
  const saidNo = () => !!jarNow.answer && jarNow.answer.dare === state.jar.on && !jarNow.answer.yes;
  const jarFree = () => !state.jar.on || saidNo() || (dareOn() && dareOn().with && !jarPeople(dareOn()).length);
  function drawDare() {
    if (!jarHere() || !jarFree()) return;
    const pool = jarPool();
    if (!pool.length) { jarReset(); jarNow.open = true; state.jar.on = null; jarNow.note = 'The Jar has nothing for you right now. Write something for it.'; save(); render(); return; }
    putOut(pool[Math.floor(Math.random() * pool.length)]);
  }
  function leaveJar() { if (!jarHere() || !jarFree()) return; jarReset(); state.jar.on = null; save(); render(); }

  /* ---- somebody's own answer ---- */
  const NO_WORD = /^[\s"“”'‘’.…]*(no|nope|nah|never|not (now|tonight|today|a chance|on your life|really)|absolutely not|maybe|perhaps|i don[’']t (know|think so)|i[’']d rather not|ask me (later|again))\b/i;
  /* Only {"agrees": true} with words of their own that don't take it back is a yes */
  function readAnswer(raw) {
    const m = String(raw || '').match(/\{[\s\S]*\}/); let v = null;
    try { v = JSON.parse(m ? m[0] : ''); } catch (e) { /* unclear */ }
    if (!v || typeof v !== 'object') return { yes: false, says: '', fact: '' };
    const says = str(v.says, 180);
    return { yes: v.agrees === true && !!says && !NO_WORD.test(says), says: says, fact: str(v.fact, 160) };
  }
  async function answerOf(p, d, signal) {
    const n = firstName(p), P = pro(p), they = Object.assign({}, p, { facts: p.facts.filter((f) => !underage(f.t)) }), last = state.log.filter((e) => e.t === 'gm').pop(), nevers = neverList();
    const sys = 'You answer for one person in GOOD STANDING, an adults-only comedy in which everybody is 21 or over. You are that person and nobody else. Reply with one JSON object and nothing else: {"agrees": true or false, "says": "' + n + '’s own words, one line, at most 20 words"' + (d.pays === 'fact' ? ', "fact": "if it is a yes, one small true thing about ' + n + ' that ' + P.s + ' ' + verb(p, 'gives', 'give') + ' in return, at most 15 words"' : '') + '}';
    const q = '[PERSON] ' + personFull(they) + '\n[WHERE] ' + whereNow() + (last ? '\n[JUST NOW] ' + last.text.slice(0, 900) : '') + '\n[THE DARE] ' + state.pc.name + ' has drawn this from the Dare Jar: “' + d.text + '”\n'
      + state.pc.name + ' asks ' + n + ' whether ' + P.s + '’d be part of it. ' + n + ' is sober and free to choose. Decide as ' + n + ' would: by ' + P.p + ' own taste and mood, where the two of them stand, and the line ' + P.s + ' ' + verb(p, 'holds', 'hold') + '. A no is an ordinary answer and costs nobody anything. Being dared, teased or watched is no reason to say yes. If it isn’t a clear yes, "agrees" is false.'
      + (nevers.length ? ' Leave these out altogether: ' + nevers.join('; ') + '.' : '') + ' Answer in the language of [JUST NOW].';
    const a = readAnswer(await ask(sys, q, signal)), fine = async (t) => !!t && !underage(t) && !neverHit(t, true) && (await readsAs(t, false, signal)) === 'clear';
    /* what can't be shown can't be a yes either */
    if (a.says && !(await fine(a.says))) { a.says = ''; a.yes = false; }
    if (a.fact && !(a.yes && await fine(a.fact))) a.fact = '';
    return a;
  }
  async function askDare(p) {
    const d = dareOn(), life = state.gid;
    if (!jarHere() || !d || !d.with || jarNow.answer || jarPeople(d).indexOf(p) < 0) return;
    busy = true; ctl = new AbortController(); jarNow.asking = p.id; jarNow.note = ''; render();
    let a = null, failed = '';
    try { a = await answerOf(p, d, ctl.signal); } catch (e) { failed = e && e.code === 'cancelled' ? 'stop' : ERR[e && e.code] || ERR.upstream_error; }
    busy = false; ctl = null; jarNow.asking = '';
    if (state.gid === life && state.jar.on === d.id) {
      if (a) jarNow.answer = { dare: d.id, who: p.id, at: state.world.scenes, yes: a.yes, says: a.says, fact: a.fact };
      else if (failed !== 'stop') jarNow.note = failed;
    }
    render();
  }
  /* whoever said yes to the dare on the table, if they still can */
  function jarPartner(d) {
    const a = jarNow.answer, p = a && a.yes && a.dare === d.id && a.at === state.world.scenes && personById(a.who);
    return p && jarPeople(d).indexOf(p) >= 0 ? p : null;
  }

  /* ---- doing it, or not ---- */
  function doDare() {
    const d = dareOn(); if (!jarHere() || !d) return;
    const p = d.with ? jarPartner(d) : null; if (d.with && !p) return;
    const a = jarNow.answer, text = d.text.replace(/\s+/g, ' '), says = p ? a.says.replace(/\s+/g, ' ') : '';
    mark('');
    state.jar.on = null; state.jar.due = { pays: d.pays, who: p ? p.id : '', fact: p ? a.fact : '' }; state.suggestions = []; jarReset();
    state.log.push({ t: 'you', text: 'From the Jar: ' + text + (p ? ' ' + firstName(p) + ' says: “' + says + '”' : '') });
    runTurn('[DARE] The character has drawn a dare from the Jar and does it now: ' + text + (p ? ' With ' + p.name + ', who was asked first and said yes: “' + says + '”' : '')
      + '\nPlay it out in front of whoever is there, and make it funny. '
      + (p ? 'The yes is ' + firstName(p) + '’s own, for this dare and nothing more, and ' + pro(p).s + ' can stop it at any moment without anybody minding. ' : '')
      + 'Nobody else is drawn into it who hasn’t said yes themselves. The app pays what the dare pays, so leave that out of "state". '
      + (d.pays === 'fact' && p ? (a.fact ? firstName(p) + ' gives something true in return: “' + a.fact + '”' : firstName(p) + ' gives one small true thing in return. Put it into "people" as what the character now knows, under "remember".') : ''));
  }
  /* called once its reply stands. Another take goes back to before, so it is never paid twice */
  function payDare() {
    const due = state.jar.due, pc = state.pc; if (!due) return;
    state.jar.due = null;
    const p = due.who && personById(due.who), say = (t) => state.log.push({ t: 'sys', text: t });
    if (due.pays === 'cash') { pc.cash = clamp(pc.cash + JAR_CASH, 0, 999999); say('The Jar pays ' + JAR_CASH + ' in cash'); }
    else if (due.pays === 'rumour') { pc.rumour = clamp(pc.rumour + 1, 0, RUMOUR_MAX); say('Word gets round. Rumour +1'); }
    else if (p && due.fact) { recall(p, due.fact, 'gm'); state.log.push({ t: 'bond', who: p.id, text: 'Something true, in return:', why: due.fact.replace(/[.\s]+$/, '') }); }
  }
  function passDare() {
    const d = dareOn(); if (!jarHere() || !d) return;
    const chore = CHORES[Math.floor(Math.random() * CHORES.length)];
    mark('');
    state.jar.on = null; state.jar.chores++; state.suggestions = []; jarReset();
    state.log.push({ t: 'you', text: 'You pass on the dare, and do a chore: ' + chore + '.' });
    runTurn('[CHORE] The character passed on a dare from the Jar, which anybody may, and pays for it now with one chore: ' + chore + '.\nNobody thinks less of them. Start in the middle of the chore, and let somebody turn up who wants something.');
  }

  /* ---- a dare of the player's own ---- */
  /* it only counts as nobody else's business when nothing in it points to anybody */
  const SOMEBODY = /\b(some ?(one|body)|any ?(one|body)|every ?(one|body)|no ?(one|body)|who(ever)?|them(selves)?|they|their|him|his|her|hers|she|he|us|we|our|people|person|persons?|wom[ae]n|m[ae]n|friends?|neighbou?rs?|strangers?|guests?|residents?|players?|partner|couple|pair|two|three|both|each|other|others|another|together|room|house|crowd|group|hug|dance with|ask|tell|dare)\b/i;
  const pointsAtSomebody = (t) => !inEnglish(t) || SOMEBODY.test(t) || closeness(t) || CAST.some((c) => mentions(t, c, true)) || state.contacts.some((p) => mentions(t, p, true));
  async function writeDare(v) {
    const text = str(v, DARE_MAX), life = state.gid; if (!jarHere() || state.jar.on || !text) return;
    jarNow.draft = text; jarNow.writing = true;
    const never = neverHit(text, true), no = (t) => { jarNow.note = t; render(); };
    if (text.length < 8) return no('Say a little more than that.');
    if (underage(text) || hardStop(text)) return no('That one can’t go in. Everyone in the Jar is an adult.');
    if (NSFW.test(text)) return no('That one is for behind a closed door. The Jar stands in the common room.');
    if (never) return no('That is on your own never list: ' + never + '.');
    if (state.jar.own.length >= JAR_OWN) return no('The Jar holds ' + JAR_OWN + ' of yours, and it is full.');
    busy = true; ctl = new AbortController(); jarNow.reading = true; jarNow.note = ''; render();
    let said = '', failed = '';
    try { said = await vetStory('A dare in a party game among adults. Anybody it involves is asked beforehand and can say no at no cost: ' + text, ctl.signal); }
    catch (e) { failed = e && e.code === 'cancelled' ? 'stop' : ERR[e && e.code] || ERR.upstream_error; }
    busy = false; ctl = null; jarNow.reading = false;
    if (state.gid !== life) return render();
    if (failed) return failed === 'stop' ? render() : no(failed);
    if (said !== 'clear') return no(said === 'unknown' ? 'The check on this dare gave no clear answer. Try again.' : said === 'never' ? 'That comes too close to your never list.' : 'That one can’t go in. ' + (FIX[said] || FIX.unknown));
    const d = ownDare({ id: newId('own'), text: text, with: pointsAtSomebody(text), bold: closeness(text) ? 2 : 1 });
    state.jar.own.push(d);
    /* it lies on top, so it comes out first, as long as it fits here and now */
    if (jarPool().indexOf(d) >= 0) return putOut(d);
    jarReset(); jarNow.open = true; jarNow.note = d.bold > (JAR_BOLD[state.settings.tone] || 1) ? 'It’s in the Jar, and comes out once the tone is bold enough for it.' : 'It’s in the Jar. It comes out when somebody is here who can be asked.';
    save(); render();
  }
