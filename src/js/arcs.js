  /* ---------- turning points ----------
     Nine of the cast have a story of their own: four turning points, written beside them in story/cast.js. Dot has none, and wants none. Anyone
     else who matters gets three, built from what they want. One comes up when that person trusts the player enough and there has been time to
     breathe, and only one at a time across the whole house. The game master plays it and says how it went. Well, badly or neither: the next one builds on that. */
  const TURN_GAP = 4, TURN_LONG = 10;
  const HOW = { well: 'It went well.', badly: 'It went badly.', open: 'It was left open.' };
  const ANY_ARC = [
    { need: 2, name: 'The first try', what: '{n} makes a first real move towards what {n} wants: {want}. It turns out harder than expected. The character sees it happen or hears of it, and can step in, hold back or get it wrong.' },
    { need: 3, name: 'The price', what: 'What {n} wants, {want}, turns out to cost something {n} never meant to pay: money, a friend, or a line {n} holds to. There is a choice to make, and {n} would like to hear what the character thinks before making it.' },
    { need: 3, name: 'The last step', what: 'It is settled now, one way or the other: {n} gets it, loses it, or finds it was the wrong thing to want. What went before decides how strong a hand {n} has.' }
  ];
  const arcOf = (p) => (p.lock ? [] : p.cast ? castBy(p.cast).arc : p.want && (p.own || p.trust >= 3 || p.arc.on || p.arc.done.length) ? ANY_ARC : []);
  const nextTurn = (p) => arcOf(p)[p.arc.done.length] || null;
  const bare = (t) => String(t || '').replace(/[.\s]+$/, '');
  const turnText = (p, t) => t.what.replace(/\{n\}/g, firstName(p)).replace(/\{want\}/g, bare(p.want.charAt(0).toLowerCase() + p.want.slice(1)));
  const howOf = (v) => { const s = low(v); return /^(well|good|won|success)/.test(s) ? 'well' : /^(bad|lost|fail)/.test(s) ? 'badly' : /^(open|neither|unsettled|undecided)/.test(s) ? 'open' : ''; };
  /* on: a turning point is being played. since: the scene it began in, or the last one ended in. done: how each one went */
  function readArc(a) {
    const out = { on: 0, since: -1, done: [] };
    if (!a || typeof a !== 'object') return out;
    (Array.isArray(a.done) ? a.done : []).slice(0, 6).forEach((d) => { if (d && HOW[d.how]) out.done.push({ how: d.how, why: underage(d.why) ? '' : str(d.why, 120) }); });
    out.on = a.on ? 1 : 0; if (isNum(num(a.since))) out.since = num(a.since);
    return out;
  }
  /* what someone from the cast wants once their story is over */
  function wantAfter(c, arc) { const last = arc.done.length >= c.arc.length ? arc.done[c.arc.length - 1] : null; return (last && c.end[last.how]) || c.want; }

  /* After a scene. Says whether a turning point began, so that nobody else comes knocking at the same moment */
  function startTurn() {
    const now = state.world.scenes, on = state.contacts.find((p) => p.arc.on);
    if (on) { if (now - on.arc.since >= TURN_LONG) endTurn(on, 'open', ''); return false; }
    if (state.flags.down) return false;
    const here = peopleHere(''), near = (p) => here.indexOf(p) >= 0;
    const p = state.contacts.filter((x) => { const t = nextTurn(x); return t && !isOut(x.id) && x.trust >= t.need && now - x.arc.since >= TURN_GAP; })
      .sort((a, b) => near(b) - near(a) || b.trust + b.pull - a.trust - a.pull || a.arc.done.length - b.arc.done.length)[0];
    if (!p) return false;
    const P = pro(p), n = firstName(p);
    p.arc.on = 1; p.arc.since = now; p.called = state.lastCall = now;
    state.events.push('A turning point in the life of ' + p.name + (near(p) ? ' begins in this scene or the next. ' : ' brings ' + P.o + ' to the character in the next scene or two. ') + turnText(p, nextTurn(p))
      + ' Let it come up by itself, through what ' + n + ' says and does, and give it room: it takes at least two replies. The character decides how far to get involved, and can get it wrong. How ' + P.p + ' earlier turning points went decides how hard this one is. Once it has clearly gone one way or the other, say so with "turn" in "people".');
    return true;
  }
  /* the game master's word that it is settled. Never in the same reply that brought it up */
  function settleTurn(p, said, why, told) { const how = howOf(said); if (how && p.arc.on && state.world.scenes > p.arc.since && nextTurn(p)) endTurn(p, how, why, told); }
  function endTurn(p, how, why, told) {
    const t = nextTurn(p), y = underage(why) ? '' : bare(str(why, 120));
    p.arc.on = 0; p.arc.since = state.world.scenes;
    if (!t) return;
    p.arc.done.push({ how: how, why: y });
    if (p.cast) p.want = wantAfter(castBy(p.cast), p.arc);
    /* when the same reason has just been given for a change of trust, it isn't said twice */
    state.log.push({ t: 'turn', who: p.id, name: t.name, how: how, why: told ? '' : y });
    if (fileGone(p.cast, p.arc)) handOver();
  }
  /* for the game master */
  function arcFor(p, o) {
    const list = arcOf(p), t = p.arc.on && nextTurn(p);
    if (p.arc.done.length) o.their_story = p.arc.done.map((d, i) => (list[i] ? list[i].name + '. ' : '') + HOW[d.how] + (d.why ? ' ' + d.why + '.' : ''));
    if (t) o.turning_point = t.name + '. ' + turnText(p, t);
  }

  /* on their card */
  function storyPart(p) {
    const list = arcOf(p), P = pro(p); if (!list.length) return null;
    const box = el('div', 'theirs'), ol = el('ol', 'turns'), row = (name, cls, text) => { const li = el('li', cls); li.dir = 'auto'; li.append(el('b', '', name), el('span', '', text)); ol.append(li); };
    p.arc.done.forEach((d, i) => { if (list[i]) row(list[i].name, d.how, HOW[d.how] + (d.why ? ' ' + d.why + '.' : '')); });
    const t = p.arc.on && nextTurn(p), left = list.length - p.arc.done.length - (t ? 1 : 0);
    if (t) row(t.name, 'now', 'Happening now.');
    box.append(el('h4', '', cap(P.p) + ' story')); if (ol.children.length) box.append(ol);
    box.append(el('p', 'note', !left ? (t ? 'This is the last of it.' : 'That was the last of it. What comes next is between the two of you.') : ol.children.length ? 'There’s more to come.' : 'Nothing has come to a head yet. It will, once ' + P.s + ' ' + verb(p, 'trusts', 'trust') + ' you with it.'));
    return box;
  }
  /* in the story, when one is settled */
  function turnLine(e) {
    const p = personById(e.who), n = el('div', 'turned ' + (HOW[e.how] ? e.how : 'open')), w = el('div'), f = tinyFace(p), name = p ? firstName(p) : 'them';
    if (f) n.append(f);
    w.append(el('p', 'what', e.name), el('p', '', (e.how === 'well' ? 'It went well for ' + name + '.' : e.how === 'badly' ? 'It went badly for ' + name + '.' : cap(name) + ' left it open.') + (e.why ? ' ' + e.why + '.' : '')));
    w.dir = 'auto'; n.append(w); return n;
  }
