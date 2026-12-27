  const isBare = (text) => false;
  function compose(subject, lim) {
    const style = trim(str(state.settings.styleText, 240)), tail = 'All people are adults.';
    return { head: (trim(subject) + (style ? '. ' + style : '')).slice(0, Math.max(200, lim - tail.length - 3)), tail: tail };
  }