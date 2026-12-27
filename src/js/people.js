  /* Softened drunk/asleep handling */
  const isOut = (id) => (state.drunk[id] || 0) > state.world.scenes;
    if (isOut(p.id)) o.for_now = 'Drunk or asleep. Play any heat carefully and only if they clearly want it.';