  /* ---------- the same moment from a second story model ----------
     Another model writes the latest reply again. The two stand next to each other with their prices until the player keeps one. Until then the
     story stays as it was, and nothing of the second is drawn or read aloud. It counts as a take, so both can be leafed through afterwards. */
  let rival = '';
  const canPair = () => canTake() && takes.list.length < TAKE_CAP && models.text.length > 1, pairOpen = () => canTake() && !!takes.pair;
  const modelName = (id) => (byId(models.text, id) || { name: id }).name;
  /* what to know about a story model before picking it */
  const storyWarn = (m) => (state.settings.tone === 'explicit' && !m.unc ? ' It may refuse explicit scenes.' : '') + (m.away ? ' Venice passes this one on to another company, without your name.' : '');
  const others = () => models.text.filter((m) => m.id !== takes.by[takes.at]).sort(storySort);
  /* the one from last time, or the first that suits the tone and that Venice runs itself */
  function pickRival() {
    const list = others(), free = state.settings.tone === 'explicit';
    rival = (byId(list, state.settings.rival) || list.find((m) => !m.away && (m.unc || !free)) || list[0]).id;
  }
  function askRival() {
    if (!canPair()) return;
    pickRival(); if (tab !== 'story') setTab('story');
    renderTools(); const s = $('rivalPick'); if (s) s.focus();
  }
  function rivalBox() {
    const box = el('div', 'aside rival'), list = others(), lab = el('label', '', 'Write this moment again with'), sel = el('select', 'in'), note = el('p', 'note'), row = el('div', 'actions');
    if (!byId(list, rival)) pickRival();
    lab.htmlFor = sel.id = 'rivalPick';
    list.forEach((m) => { const o = el('option', '', m.name + ', $' + replyUsd(m).toFixed(4) + (m.unc ? ', uncensored' : '') + (m.play ? ', role-play' : '') + (m.away ? ', not private' : '')); o.value = m.id; sel.append(o); });
    const tell = () => { note.textContent = 'You then see both and keep one. The price is for one reply.' + storyWarn(byId(list, rival)); };
    sel.value = rival; sel.addEventListener('change', () => { rival = sel.value; tell(); }); tell();
    row.append(btn('primary', 'Write it', () => { const id = rival; if (!canPair() || !byId(models.text, id)) return; state.settings.rival = id; saveSettings(); anotherTake(id); }),
      btn('ghost', 'Cancel', () => { rival = ''; renderTools(); }));
    box.append(lab, sel, note, row);
    return box;
  }
  /* one of the two: who wrote it, what a reply costs, and all it added to the story */
  function slip(id, take) {
    const m = byId(models.text, id), n = el('section', 'slip');
    n.setAttribute('aria-label', modelName(id));
    n.append(el('h3', '', modelName(id)), el('p', 'fine', m ? '$' + replyUsd(m).toFixed(4) + ' a reply' + (m.unc ? ', uncensored' : '') + (m.away ? ', not private' : '') : ''));
    if (take) {
      const s = JSON.parse(take);
      s.log.slice(JSON.parse(takes.before).log.length).forEach((e) => n.append(logLine(e)));
      if (s.pending) n.append(el('p', 'sys', 'Asks for a check: ' + s.pending.label));
    }
    return n;
  }
  /* writing: the model whose reply is still arriving. It gets an empty one to arrive in */
  function pairView(writing) {
    const box = el('div', 'twice'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'The same moment from two models');
    (writing ? [takes.at] : takes.pair).forEach((i) => {
      const n = slip(takes.by[i], takes.list[i]); box.append(n); if (writing) return;
      const b = btn('ghost', 'Keep this one', () => keepReply(i)); b.setAttribute('aria-label', 'Keep the reply from ' + modelName(takes.by[i])); n.append(b);
    });
    if (writing) box.append(slip(writing));
    return box;
  }
  function keepReply(i) {
    if (!pairOpen()) return;
    const id = takes.by[i], offer = id !== textModel(!!state.scene) ? id : ''; takes.pair = null;
    if (i !== takes.at) { showTake(i, offer); if (state.settings.read) Voice.readLast(); } else { takes.offer = offer; save(); render(); }
  }
  function rivalOffer() {
    const m = byId(models.text, takes.offer), box = el('div', 'aside rival'), near = !!state.scene; if (!m) return box;
    box.append(el('p', 'note', 'Kept the reply from ' + m.name + '.'), btn('ghost', 'Use ' + m.name + ' from now on', () => {
      state.settings[near ? 'sceneModel' : 'textModel'] = m.id; takes.offer = ''; lifeNote = m.name + (near ? ' writes private scenes now.' : ' writes the story now.') + ' Change it under More.';
      saveSettings(); renderSettings(); renderTools();
    }));
    return box;
  }
