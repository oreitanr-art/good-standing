  /* until which scene somebody is in no state to say yes: they have had too much to drink, or they are asleep. Softened — tipsy heat is allowed if they want it. */
  const isOut = (id) => (state.drunk[id] || 0) > state.world.scenes;
  /* ... in person record ... */
    if (isOut(p.id)) o.for_now = 'Drunk or asleep. Play any heat carefully and only if they clearly want it.';