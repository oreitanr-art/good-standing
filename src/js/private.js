  /* ---------- private scenes ----------
     The clock stops, and the dice, the plot and the pictures wait outside. It starts only when the player taps the button,
     goes one beat at a time, and ends the moment they say so. */
  /* Drink and sleep still matter for clear non-consent, but tipsy adult heat between willing people is fine. */
  const ableTo = (p) => canPartner(p) && !isOut(p.id) && !isOut('me') && !state.flags.down;