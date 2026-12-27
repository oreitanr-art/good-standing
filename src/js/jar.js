  /* ---------- the Dare Jar ---------- */
  const DARES = [
    { id: 'serenade', week: 1, bold: 1, text: 'Serenade someone in the common room. Badly is fine.', with: true, reward: 'rumour' },
    { id: 'truth', week: 1, bold: 1, text: 'Tell a true story about your worst roommate. Keep it short.', with: false, reward: 'rumour' },
    { id: 'dance', week: 1, bold: 1, text: 'Teach the room a dance you barely know.', with: false, reward: 'cash' },
    { id: 'toast', week: 1, bold: 1, text: 'Make a toast to the house that is sincere and ridiculous.', with: false, reward: 'rumour' },
    { id: 'swap', week: 1, bold: 1, text: 'Swap one item of clothing with someone who agrees.', with: true, reward: 'rumour' },
    { id: 'cook', week: 1, bold: 1, text: 'Cook something edible from whatever is in the kitchen.', with: false, reward: 'cash' },
    { id: 'kiss', week: 1, bold: 2, text: 'Ask someone for a kiss. If it’s a yes, collect.', with: true, reward: 'rumour' },
    { id: 'flirt', week: 1, bold: 2, text: 'Flirt with someone for a full minute without laughing.', with: true, reward: 'rumour' },
    { id: 'secret', week: 2, bold: 2, text: 'Trade a small true secret with someone who offers one back.', with: true, reward: 'fact' },
    { id: 'dare-plain', week: 2, bold: 3, text: 'Tell someone plainly what you’d like to do with your evening. They answer, and the answer stands.', with: true, reward: 'rumour' },
    { id: 'massage', week: 3, bold: 2, text: 'Offer a shoulder rub to someone who wants one.', with: true, reward: 'rumour' },
    { id: 'bet', week: 4, bold: 1, text: 'Bet a chore on a silly fact about the house.', with: true, reward: 'cash' },
    { id: 'poem', week: 1, bold: 1, text: 'Write a three-line poem about the person to your left and read it.', with: true, reward: 'rumour' },
    { id: 'challenge', week: 1, bold: 1, text: 'Challenge someone to a thumb war. Winner picks the next song.', with: true, reward: 'cash' },
    { id: 'confession', week: 1, bold: 2, text: 'Admit the most embarrassing thing in your boxes.', with: false, reward: 'rumour' },
    { id: 'body', week: 3, bold: 3, text: 'Describe, in one sentence, the part of someone here you keep noticing. They can stop you.', with: true, reward: 'rumour' }
  ];
  function dareBold() { const t = state.settings.tone; return t === 'explicit' ? 3 : t === 'mature' ? 2 : 1; }
  function daresFor(week, bold) {
    const never = (neverList() || []).join(' ').toLowerCase();
    return DARES.filter((d) => d.week <= week && d.bold <= bold && !never.split(/[,;]/).some((n) => n.trim() && d.text.toLowerCase().indexOf(n.trim()) >= 0));
  }
  function drawDare() {
    const week = (state.world && state.world.week) || 1, bold = dareBold();
    const last = (state.jar.drawn || []).slice(-5);
    const pool = daresFor(week, bold).filter((d) => last.indexOf(d.id) < 0);
    if (!pool.length) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    state.jar.on = pick;
    state.jar.drawn = (state.jar.drawn || []).concat(pick.id).slice(-12);
    save();
    return pick;
  }
  function passDare() {
    state.jar.on = null;
    if (!state.pc) return 'You pass.';
    state.pc.conditions = (state.pc.conditions || []).concat('owe a chore');
    save();
    return 'You pass. You owe a chore.';
  }
  function doDare(withName) {
    const d = state.jar.on;
    if (!d) return null;
    state.jar.on = null;
    const line = '[DARE] ' + d.text + (withName ? ' With ' + withName + '.' : '') + ' Reward: ' + d.reward + '.';
    save();
    return line;
  }
  function canPick(p) { return p && !isOut(p.id) && !isOut('me'); }
  function jarPeople() { return peopleHere('', true).filter(canPick); }
  function writeDare(text) {
    const t = String(text || '').trim();
    if (!t || t.length > 200) return false;
    if (underage(t)) return false;
    const own = { id: 'own-' + Date.now(), week: 1, bold: 1, text: t, with: /\b(someone|them|him|her|you)\b/i.test(t), reward: 'rumour' };
    state.jar.own = (state.jar.own || []).concat(own).slice(-20);
    state.jar.on = own;
    save();
    return true;
  }
  function askDareYes(name) {
    const d = state.jar.on;
    if (!d || !d.with) return null;
    const p = (state.contacts || []).find((c) => c.name === name);
    if (!p || !canPick(p)) return 'They can’t be asked right now.';
    return '[DARE ASK] ' + name + ' is asked about this dare: "' + d.text + '". They answer first, in one line. Anything unclear is a no. A no costs nobody anything.';
  }
  function laundryWho() {
    const awake = peopleHere('', true).filter((p) => !isOut(p.id));
    if (!awake.length) return null;
    return awake[Math.floor(Math.random() * awake.length)].name;
  }
