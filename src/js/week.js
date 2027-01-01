  /* ---------- the week's event ----------
     What a week is about stands in [SCENE] until the game master says it has happened. Nobody has to go: a week that ends without it is talked
     about afterwards. The week itself always comes from the clock. */
  function weekOn() {
    const at = nowAt();
    return at.over || state.flags.weekDone === at.week.n ? '' : at.week.name + '. ' + at.week.event;
  }
  const weekMissed = (w) => (state.flags.weekDone === w.n ? '' : 'Week ' + w.n + ', “' + w.name + '”, is over: ' + w.event + ' The character may have missed it. Let them hear about it soon, from somebody who was there and tells it with relish.');
