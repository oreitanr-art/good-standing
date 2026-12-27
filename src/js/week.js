  /* ---------- the week's event ---------- */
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
  function lateCost() {
    const at = typeof nowAt === 'function' ? nowAt() : null;
    if (!at || !at.slot || at.slot.level < 2 || !state.pc) return;
    if (state.flags && state.flags.lastLate === state.world.scenes) return;
    state.pc.energy = Math.max(0, (state.pc.energy || 0) - 1);
    state.flags = state.flags || {};
    state.flags.lastLate = state.world.scenes;
    save();
  }
  function rentDue() {
    const w = weekNow().n;
    if (w !== 4 && w !== 8) return null;
    if (state.flags && state.flags['rent' + w]) return null;
    return '[EVENT] Rent is due: 80 cash. If it isn’t there, Dot offers a chore, never a favour.';
  }
