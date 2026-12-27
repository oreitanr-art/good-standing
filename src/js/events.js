  /* ---------- events, Open Doors, column, hearing ----------
     Data and small helpers for weeks 1–12. */
  const EVENTS = {
    1: { open: 'Boxes burst in the hall. Then the notice goes up.', wrong: 'Someone’s things are in the wrong room.', leave: 'The house knows it is condemned.' },
    2: { open: 'Naming supper. New residents get a house name.', wrong: 'Someone hates their name and argues.', leave: 'First nicknames stick.' },
    3: { open: 'Open Doors night. Cards go up on every door.', wrong: 'Someone walks into the wrong room.', leave: 'A closed door is law from now on.' },
    4: { open: 'The Quorum reopens. Rent is due.', wrong: 'The bar is a mess and the till is short.', leave: 'The house may sell drink, never at a profit.' },
    5: { open: 'Imogen arrives with a clipboard.', wrong: 'She finds the bar.', leave: 'A guest who stays seven nights is a resident.' },
    6: { open: 'Regatta against Larch House.', wrong: 'Someone falls in.', leave: 'A lost bet is paid in public.' },
    7: { open: 'Masquerade. Masks on.', wrong: 'Someone is recognised.', leave: 'What is said in a mask is not repeated.' },
    8: { open: 'A house document turns up in the university file.', wrong: 'Lexi is blamed.', leave: 'An accusation needs two witnesses.' },
    9: { open: 'Snowed in. One stove.', wrong: 'Power fails.', leave: 'In an emergency the porter commands.' },
    10: { open: 'The road opens. Choose who to travel with.', wrong: 'Someone stays behind.', leave: 'Whoever leaves may always return.' },
    11: { open: 'Finals above. The missing page below.', wrong: 'The spring is neglected.', leave: 'The spring belongs to whoever tends it.' },
    12: { open: 'The hearing by day, the last party by night.', wrong: 'A count is weak.', leave: 'The house votes once.' }
  };
  const DOOR_CARDS = ['closed', 'talk', 'drink', 'dance', 'ask'];
  function doorCard(p) {
    if (!p || isOut(p.id)) return 'closed';
    const pull = p.pull || 0, trust = p.trust || 0;
    if (pull >= 4 && trust >= 3) return 'ask';
    if (pull >= 3) return 'dance';
    if (trust >= 2) return 'drink';
    if (trust >= 1) return 'talk';
    return 'closed';
  }
  function hearingCounts() {
    const pc = state.pc || {}, cash = pc.cash || 0, rumour = pc.rumour || 0, scrutiny = pc.scrutiny || 0;
    const members = (state.contacts || []).filter((p) => (p.trust || 0) >= 3).length;
    return {
      money: Math.min(5, Math.floor(cash / 20)),
      members: Math.min(5, members),
      record: Math.max(0, 5 - scrutiny),
      proof: Math.min(5, Math.floor((pc.rumour || 0) / 2))
    };
  }
  function endingOf() {
    const c = hearingCounts(), strong = (k) => c[k] >= 4;
    if (strong('money') && strong('members') && (strong('record') || strong('proof'))) return 'Saved';
    if (strong('money') && strong('members')) return 'Bought';
    if (!strong('money') && !strong('members')) return 'Lost';
    return 'Sold';
  }
