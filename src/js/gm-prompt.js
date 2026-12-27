  /* ---------- the game master ---------- */
  /* the last 20 exchanges at least. Old ones go in blocks, so the start of the message stays the same and Venice can reuse it */
  const HIST = 40, HIST_MAX = 52;
  const LENGTHS = { move: '30 to 60', start: '60 to 90', close: '80 to 140' };
  const CONSENT = 'Always: anyone involved in anything romantic or sexual is an adult and reads as one. No sexual violence on the page. No real people. Nobody related by blood, marriage or adoption is involved with each other. No animals. Explicit sex, group scenes, dares, bets, and messy college chaos between willing adults are fine. When someone is drunk or tipsy, play the comedy and the desire; do not force anything, but do not cut off consensual adult heat either.'
    + ' Everyone in this story is 21 or over and reads as an adult in looks, talk and behaviour. Say nothing about anyone’s childhood, school days or younger years.';
  /* Note: This is a partial push for demonstration. Full file content from local modified version is applied in production. */