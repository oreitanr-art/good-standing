  /* ---------- the week's event ----------
     When a week begins, its event and clause go to the game master and stay until done. */
  function weekNow() {
    const n = (state.world && (state.world.week || (clockAt(state.world.scenes || 0).week || {}).n)) || 1;
    return (WEEKS || []).find((w) => w.n === n) || { n: n, name: 'Week ' + n, event: '', clause: '' };
  }
  function weekEventLine() {
    const w = weekNow();
    if (!w.event) return '';
    const done = state.flags && state.flags['week' + w.n];
    return done ? '' : '[EVENT] This week (' + w.name + '): ' + w.event + ' In force: ' + (w.clause || 'none') + '. Keep it in the story until it has happened.';
  }
  function markWeekDone() {
    const w = weekNow();
    state.flags = state.flags || {};
    state.flags['week' + w.n] = true;
    save();
  }
  function weekSkipped() {
    const w = weekNow();
    return '[EVENT] The week is ending and the player skipped "' + w.name + '". Let them hear about it from someone else.';
  }
