  /* ---------- the clock ----------
     The calendar is in story/term.js: twelve weeks, six slots to a week, two scenes to a slot. This turns the scenes played so far into the hour,
     and the place makes it play a little earlier or later than the clock says. A private scene stops it. */
  const RISK = { standard: 0, risky: -1, desperate: -2 };
  /* how a level reads after a word: "Mischief on a big night" */
  const LEVEL = ['by day', 'in the evening', 'late at night', 'on a big night'];
  /* said in the story when the hour changes */
  const HOUR_LINE = {
    midday: 'Midweek, and daylight', midevening: 'Evening. The lamps come on', midlate: 'Late. The sensible ones have gone to bed',
    endday: 'The weekend, by daylight', endevening: 'Saturday evening. Somebody has put music on', endlate: 'Late on Saturday. Somebody is singing on the stairs'
  };
  /* once the term is over the hours still go round, with nothing on the calendar and no more big nights */
  function nowAt() {
    const at = clockAt(state.world.scenes); if (!at.over) return at;
    const n = state.world.scenes % (SLOTS.length * SCENES_PER_SLOT);
    return { week: Object.assign({}, at.week, { big: false }), slot: SLOTS[Math.floor(n / SCENES_PER_SLOT)], left: SCENES_PER_SLOT - n % SCENES_PER_SLOT, over: true };
  }
  const placeNow = () => PLACES[state.world.place] || PLACES.common;
  const levelNow = () => levelAt(nowAt(), placeNow().off);
  const isBig = (at) => at.week.big && at.slot.id === 'endlate';
  /* a reader's card opens the stacks at any hour. That is the final-year's perk */
  const isOpen = (key) => { const p = PLACES[key], at = nowAt(); return !!p && at.week.n >= (p.from || 1) && (p.shut.indexOf(at.slot.hour) < 0 || (key === 'stacks' && !!state.pc && state.pc.origin === 'final')); };
  /* inside a sentence: "the Quorum" */
  const inText = (name) => String(name).replace(/^The /, 'the ');
  /* where someone is, in one phrase: "Behind the bar, in the Quorum" */
  const whereNow = () => { const spot = state.world.spot, name = placeNow().name; return spot && low(spot) !== low(name) ? spot + ', in ' + inText(name) : name; };
  /* a place by its key or by its name, whatever the game master wrote */
  function placeKey(v) { const t = low(v).replace(/^the\s+/, ''); return Object.keys(PLACES).find((k) => k === t || low(PLACES[k].name).replace(/^the\s+/, '') === t) || ''; }
  const clausesNow = () => WEEKS.slice(0, nowAt().week.n).map((w) => w.clause);

  /* One scene has been played. A new slot or a new week says so in the story and tells the game master. A new week is news enough: it returns
     true, so that nobody else comes knocking at the same moment.
     A late slot takes 1 energy as it begins, and the night after it gives 2 back. out: the character has just run out of energy, and sleeps
     through the rest of this slot and all of the next. When it is the late slot that takes the last of it, that slot is the one they miss */
  function passScene(out) {
    const was = nowAt(), pc = state.pc; state.world.scenes += out ? was.left + SCENES_PER_SLOT : 1;
    let at = nowAt(), slept = !!out;
    if (!out && at.slot !== was.slot) {
      if (was.slot.hour === 'late') pc.energy = clamp(pc.energy + 2, 0, pc.energyMax);
      if (at.slot.hour === 'late' && tire(1)) { slept = true; fallAsleep(); state.world.scenes += at.left; at = nowAt(); }
    }
    if (at.over && !was.over) { termOver(); return true; }
    if (at.week.n !== was.week.n) { newWeek(at, was); return true; }
    if (at.slot !== was.slot) newSlot(at);
    return slept;
  }
  function newSlot(at) {
    const big = isBig(at), shut = !isOpen(state.world.place);
    state.log.push({ t: 'sys', text: big ? 'A big night. Nobody is being sensible' : HOUR_LINE[at.slot.id] });
    Sound.play('settle');
    state.events.push('The hour has changed: ' + low(at.slot.name) + (big ? ', and a big night for the whole campus' : '') + '.' + (shut ? ' ' + placeNow().name + ' is shut now, so everybody has to leave, or to be very quiet about staying.' : '') + ' Work it into the scene.');
  }
  function newWeek(at, was) {
    const w = at.week, missed = weekMissed(was.week); if (missed) state.events.push(missed);
    state.log.push({ t: 'sys', text: 'Week ' + w.n + '. ' + w.name + '. The charter says: ' + w.clause.replace(/\.$/, '') });
    Sound.play('stamp');
    state.events.push('A new week begins: week ' + w.n + ', “' + w.name + '”, midweek and daylight. Now in force: ' + w.clause + ' This week: ' + w.event + ' Let it come up in the next scene or two, through the people it touches.');
    if (state.pc.origin === 'postgrad') state.events.push('Office hours: some time this week somebody tells the character something they shouldn’t.');
    if (w.n >= FILE_WEEK) handOver();
  }
  function termOver() {
    state.log.push({ t: 'sys', text: 'That was the twelfth week. The term is over, and nobody is asking you to leave' });
    state.events.push('The term is over. Nothing more is on the calendar, and the character stays on for as long as they like. Take the story up from wherever it stands, and let the days go by without counting them.');
  }

  /* for [SCENE]: the week, the hour, and what the hour does to a roll here. Later weeks are never mentioned */
  function clockSentence() {
    const at = nowAt(), lvl = levelNow(), shut = Object.keys(PLACES).filter((k) => !isOpen(k)).map((k) => inText(PLACES[k].name));
    return (at.over ? 'The term is over, and nothing more is on the calendar. ' : 'Week ' + at.week.n + ' of ' + WEEKS.length + ', “' + at.week.name + '”. ')
      + at.slot.name + (isBig(at) ? ', and a big night' : '') + '. Here it plays as if ' + LEVEL[lvl] + ': mischief gets ' + signA(MISCHIEF_MOD[lvl]) + ' and focus gets ' + signA(FOCUS_MOD[lvl]) + '.'
      + (at.over ? '' : ' The hour changes in ' + at.left + (at.left === 1 ? ' scene.' : ' scenes.')) + (shut.length ? ' Shut now: ' + listed(shut) + '.' : '');
  }
