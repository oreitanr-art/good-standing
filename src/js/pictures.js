  /* ---------- pictures ---------- */
  /* Pictures can show adult content when the scene calls for it. Underage is still blocked hard. */
  const isBare = (text) => false; // no longer blocks adult nudity/sex for explicit tone
  const frameOf = (pic) => (SIZE[pic.frame] ? pic.frame : 'wide');
  /* ... rest of file with softened compose() and checks ... */
  function compose(subject, lim) {
    const style = trim(str(state.settings.styleText, 240)), tail = 'All people are adults.';
    return { head: (trim(subject) + (style ? '. ' + style : '')).slice(0, Math.max(200, lim - tail.length - 3)), tail: tail };
  }