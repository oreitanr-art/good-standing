  /* ---------- house chat ----------
     One to three short messages at the end of a slot. Off until the player turns it on. */
  function chatOn() { return !!(state.settings && state.settings.chat); }
  function addChat(from, text, to) {
    if (underage(text)) return;
    state.chat = (state.chat || []).concat({ from: from, text: String(text).slice(0, 180), to: to || 'house', at: Date.now() }).slice(-40);
    save();
  }
  function chatSeed() {
    if (!chatOn()) return;
    const here = peopleHere('', true).slice(0, 3);
    if (!here.length) return;
    const lines = ['Anyone seen my towel?', 'Kitchen in ten if anyone wants noodles.', 'The notice is still on the door. Rude.', 'Who left the good mug in the laundry?'];
    addChat(here[0].name, lines[Math.floor(Math.random() * lines.length)], 'house');
  }
