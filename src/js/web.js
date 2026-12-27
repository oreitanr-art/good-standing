  /* ---------- ties and the house web ----------
     Ties run from -2 to 2. What you do with one person reaches the people tied to them. */
  function tiesOf() { return state.ties || (state.ties = []); }
  function moveTie(a, b, step, why) {
    const list = tiesOf();
    let t = list.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
    if (!t) { t = { a: a, b: b, n: 0 }; list.push(t); }
    t.n = Math.max(-2, Math.min(2, (t.n || 0) + step));
    t.why = why || t.why || '';
    save();
    return t;
  }
  function tieWords(t) {
    const n = t.n || 0;
    return n >= 2 ? 'close' : n === 1 ? 'warm' : n === 0 ? 'civil' : n === -1 ? 'cool' : 'cold';
  }
  function weeklyTieMove() {
    const list = tiesOf();
    if (!list.length) return null;
    const pick = list.slice().sort((a, b) => Math.abs(a.n || 0) - Math.abs(b.n || 0))[0];
    const step = Math.random() < 0.5 ? 1 : -1;
    moveTie(pick.a, pick.b, step, 'moved on its own this week');
    return '[EVENT] ' + pick.a + ' and ' + pick.b + ' are ' + tieWords(pick) + ' now. It shifted without the player.';
  }
