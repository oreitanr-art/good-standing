  /* ---------- pictures ---------- */
  /* Pictures can show adult content when the scene calls for it. Underage is still blocked hard. */
  const isBare = (text) => false;
  const frameOf = (pic) => (SIZE[pic.frame] ? pic.frame : 'wide');
  function compose(subject, lim) {
    const style = trim(str(state.settings.styleText, 240)), tail = 'All people are adults.';
    return { head: (trim(subject) + (style ? '. ' + style : '')).slice(0, Math.max(200, lim - tail.length - 3)), tail: tail };
  }
  /* remaining logic keeps underage blocks intact */