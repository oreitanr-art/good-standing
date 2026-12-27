  /* ---------- actions ---------- */
  let toneHinted = false;
  /* drop a move that never got its answer, so a new one can take its place */
  function takeBack() {
    const m = past.pop();
    if (m) { restore(m.was); takes = m.takes; return; }
    const last = state.log[state.log.length - 1];
    if (last && last.t === 'you') state.log.pop();
    state.lastRequest = null;
  }
  function playerAct(text) {
    text = String(text || '').trim().slice(0, 1200);
    if (!text || busy || state.pending) return;
    const act = $('act');
    if (hardStop(text) || (state.scene && underage(text))) {
      state.log.push({ t: 'sys', text: 'Good Standing doesn’t go there. Everyone in a sexual scene is an adult' });
      act.value = ''; growInput();
      save(); render(); return;
    }
    if (state.lastRequest) { if (state.lastRequest.indexOf('[PLAYER] ') !== 0) return; takeBack(); }
    mark(text);
    if (!toneHinted && state.settings.tone !== 'explicit' && NSFW.test(text)) {
      toneHinted = true;
      state.log.push({ t: 'sys', text: 'Tone is ' + (state.settings.tone === 'mature' ? 'Mature' : 'Standard') + ': scenes fade to black. Change it under More' });
    }
    state.log.push({ t: 'you', text: text });
    state.suggestions = [];
    act.value = ''; growInput();
    runTurn('[PLAYER] ' + text);
  }
  function carryOn() {
    if (busy || state.pending || state.lastRequest) return;
    mark(''); state.log.push({ t: 'you', text: 'You let it play out.' }); state.suggestions = [];
    runTurn('[CONTINUE] The character does nothing new. Let the scene move on by itself: somebody else acts, or something changes.');
  }
  function radio(name) { const r = document.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; }
  /* a stat and its number stay on one line */
  const together = (s) => s.replace(/ (?=[+±−-]\d)/g, '\u00a0');
  function cardGroup(host, name, items, pick) {
    host.textContent = '';
    items.forEach((it) => {
      const lab = el('label', 'card');
      const inp = el('input'); inp.type = 'radio'; inp.name = name; inp.value = it.id; inp.id = name + '-' + it.id; inp.checked = it.id === pick;
      lab.append(inp, el('b', '', it.name), el('span', '', it.line));
      if (it.tag) lab.append(el('em', '', together(it.tag)));
      host.append(lab);
    });
    const sync = () => {
      Array.prototype.forEach.call(host.children, (c) => c.classList.toggle('on', c.querySelector('input').checked));
      statPreview(); renderForm(); hookNote();
    };
    host.addEventListener('change', sync);
    return sync;
  }
  function hookNote() {
    const h = radio('hook'), c = castBy(radio('meet')), n = $('hookWho');
    $('ownWrap').hidden = h !== 'own'; n.hidden = h !== 'someone';
    n.textContent = c ? 'It opens with ' + c.name + ', the one you picked to meet early.' : 'Chance decides who. To choose, pick someone to meet early, further up.';
  }
  /* who a life can start with. Dot is nobody's first scene, and Imogen isn't here yet */
  const starters = () => CAST.filter((c) => c.open);
  /* whoever chance brings, among the people the player said interest them */
  function anyoneAtAll() {
    const all = starters(), like = all.filter((c) => wants.who.indexOf({ she: 'women', he: 'men', they: 'nonbinary' }[c.pro]) >= 0), from = like.length && wants.who.indexOf('anyone') < 0 ? like : all;
    return from[Math.floor(Math.random() * from.length)];
  }
  function statPreview() {
    const o = ORIGINS.find((x) => x.id === radio('origin')), c = CALLINGS.find((x) => x.id === radio('calling'));
    if (!o || !c) return;
    $('statPreview').textContent = together(STATS.map((s) => cap(s) + ' ' + sign(c.stats[s] + (o.bonus[s] || 0))).join(', ')) + ', energy\u00a0' + (c.energy + o.energy);
  }
  function meetCards() {
    const host = $('meetCards'), draw = (key) => {
      host.textContent = '';
      [{ key: '', name: 'Leave it to chance', note: '' }].concat(starters()).forEach((c) => {
        const lab = el('label', 'meetcard' + (c.key === key ? ' on' : '') + (c.key ? '' : ' chance')), inp = el('input'); inp.type = 'radio'; inp.name = 'meet'; inp.value = c.key; inp.id = 'meet-' + (c.key || 'chance'); inp.checked = c.key === key;
        lab.append(inp); if (c.key) { const f = el('div', 'face'); f.append(artImg(c.key, '', '')); paintDoor(lab, { cast: c.key }).append(f); }
        lab.append(el('b', '', c.name)); if (c.note) lab.append(el('span', '', c.age + '. ' + c.note + '.'));
        host.append(lab);
      });
    };
    draw('');
    host.addEventListener('change', () => { Array.prototype.forEach.call(host.children, (n) => n.classList.toggle('on', n.querySelector('input').checked)); hookNote(); });
  }
  function beginGame() {
    const o = ORIGINS.find((x) => x.id === radio('origin')) || ORIGINS[0];
    const c = CALLINGS.find((x) => x.id === radio('calling')) || CALLINGS[0];
    const h = HOOKS.find((x) => x.id === radio('hook')) || HOOKS[0];
    const first = castBy(radio('meet')) || (h.id === 'someone' ? anyoneAtAll() : null);
    let brief = h.id === 'someone' ? first.open : h.brief;
    if (h.id === 'own') {
      brief = str($('ownHook').value, 400);
      const bad = !brief ? 'Write a line or two so the game master has somewhere to start.' : hardStop(brief) ? 'Good Standing doesn’t run that opening. Write a different one.' : '';
      if (bad) { $('ownWarn').textContent = bad; $('ownWarn').hidden = false; $('ownHook').focus(); return; }
    }
    const name = str($('pcName').value, 40); if (!checkForm()) return;
    const me = bornLook(), d = born;
    const stats = {}; STATS.forEach((s) => { stats[s] = c.stats[s] + (o.bonus[s] || 0); });
    const energy = c.energy + o.energy;
    if (!shelve()) { $('roomWarn').textContent = noRoom(); $('roomWarn').hidden = false; return; }
    clearDesk();
    state = Object.assign(newState(), { adult: state.adult, settings: state.settings });
    state.gid = newGid(); takeOver();
    state.pc = { name: name || NAMES[Math.floor(Math.random() * NAMES.length)], look: d.own, picLook: me.look, wear: me.wear,
      origin: o.id, originName: o.name, calling: c.id, callingName: c.name, perk: o.perk, stats: stats,
      energy: energy, energyMax: energy, rumour: o.id === 'transfer' ? 1 : 0, scrutiny: 0, cash: c.cash, gear: c.gear.slice(), conditions: [], portrait: 0 };
    state.secret = pickLeak();
    state.log.push({ t: 'sys', text: 'Week 1. Move-in week at Marchbanks House' });
    if (h.id === 'someone') addPerson(fromCast(first)); else if (first) state.crossing = first.key;
    show('play'); setTab('story'); Sound.play('stamp');
    runTurn('[START] New campaign. Opening premise: ' + brief + (h.id === 'someone'
      ? '\nOpen in the middle of this. It belongs to the two of them: let ' + firstName(first) + ' speak first and let them talk. There is no job yet. Leave "job" out of the state block until one comes up by itself, and put the location in.'
      : '\nOpen in a specific place in or around Marchbanks House with the character already in the middle of something. Put the location and the job into the state block.'
        + (first ? '\nBring in ' + first.name + ' in this scene or the next, with a reason of their own to be there, and add them with "contacts_add" when they appear.' : ''))
      /* the perk of whoever transferred under a cloud */
      + (o.id === 'transfer' ? '\nSomething is being said about why the character left the last place. Let somebody bring it up early, leave open what it is, and let the player decide what it says and whether it is true.' : ''));
    /* the portrait from the form comes along if it still shows the same person */
    d.pc = state.pc; born = newDraft();
    if (d.face && d.face.look === me.look) keepFace(d, d.face.blob, me.look);
    else if (!d.busy && state.settings.pics !== 'off') queuePicture({ kind: 'mug' });
  }

  function wire() {
    const adult = $('adult'), again = () => { if (document.visibilityState === 'visible') follow(); else holdOn(); };
    /* this window is looked at again, or another one has just kept something */
    document.addEventListener('visibilitychange', again); ['focus', 'pageshow', 'storage'].forEach((ev) => window.addEventListener(ev, again));
    adult.checked = state.adult;
    adult.addEventListener('change', () => { state.adult = adult.checked; try { localStorage.setItem(LS_ADULT, adult.checked ? '1' : '0'); } catch (e) { /* not kept */ } renderTitle(); });
    $('newBtn').addEventListener('click', () => { if ($('adult').checked && apiKey) anotherLife(); });
    $('anotherBtn').addEventListener('click', anotherLife);
    $('branchBtn').addEventListener('click', branchLife);
    $('contBtn').addEventListener('click', () => {
      /* another window may have put another life here since. The button says so now, and that one wasn't asked for */
      const who = stored && stored.gid; follow(); if (!$('adult').checked || !apiKey || !stored || stored.gid !== who) return;
      let next = null; try { next = hydrate(JSON.parse(JSON.stringify(stored))); } catch (e) { lifeNote = CLOSED; renderTitle(); return; }
      enter(next); render();
    });
    $('backBtn').addEventListener('click', () => { show('title'); render(); });
    $('beginBtn').addEventListener('click', beginGame); onEnter($('createSheet'), beginGame);
    const act = $('act'), go = () => { if (!busy) playerAct(act.value); else if (ctl) ctl.abort(); };
    $('send').addEventListener('click', go);
    const jarBtn = $('jarBtn'), jarCard = $('jarCard'), jarText = $('jarText');
    if (jarBtn) jarBtn.addEventListener('click', () => {
      const d = drawDare();
      jarText.textContent = d ? d.text + (d.with ? ' (needs someone here who says yes)' : '') : 'The jar is empty for this week.';
      jarCard.hidden = false;
    });
    if ($('jarPass')) $('jarPass').addEventListener('click', () => { jarText.textContent = passDare(); });
    if ($('jarDo')) $('jarDo').addEventListener('click', () => {
      const line = doDare();
      if (line) { act.value = line.replace(/^\[DARE\] /, ''); jarCard.hidden = true; }
    });
    if ($('jarClose')) $('jarClose').addEventListener('click', () => { jarCard.hidden = true; });
    if ($('jarWrite')) $('jarWrite').addEventListener('click', () => {
      const ok = writeDare($('jarOwn').value);
      jarText.textContent = ok ? 'Your dare is in the jar. Do it or pass.' : 'That dare can’t be kept.';
    });
    const chatBtn = $('chatBtn'), chatCard = $('chatCard'), chatList = $('chatList');
    if (chatBtn) chatBtn.addEventListener('click', () => {
      if (!state.settings.chat) { state.settings.chat = true; saveSettings(); chatSeed(); }
      chatCard.hidden = !chatCard.hidden;
      chatList.innerHTML = '';
      (state.chat || []).slice(-8).forEach((m) => {
        const p = document.createElement('p'); p.className = 'note'; p.textContent = m.from + ': ' + m.text; chatList.appendChild(p);
      });
      $('chatNote').textContent = chatOn() ? 'House chat is on.' : 'Chat is off.';
    });
    const extra = $('extraCard'), extraText = $('extraText');
    const showExtra = (html) => { if (!extra) return; extraText.textContent = html; extra.hidden = false; };
    if ($('extraClose')) $('extraClose').addEventListener('click', () => { extra.hidden = true; });
    if ($('doorsBtn')) $('doorsBtn').addEventListener('click', () => {
      const lines = peopleHere('', true).map((p) => p.name + ': ' + doorCard(p));
      showExtra(lines.length ? lines.join('\n') : 'Nobody is here to hang a card.');
    });
    if ($('columnBtn')) $('columnBtn').addEventListener('click', () => showExtra(smallHours()));
    if ($('hearingBtn')) $('hearingBtn').addEventListener('click', () => {
      const c = hearingCounts();
      showExtra('Money ' + c.money + '/5 · Members ' + c.members + '/5 · Record ' + c.record + '/5 · Proof ' + c.proof + '/5. Ending: ' + endingOf() + '.');
    });
    if ($('groupBtn')) $('groupBtn').addEventListener('click', () => {
      const names = groupOffer();
      showExtra(names ? 'Group scene possible with: ' + names.join(', ') + '. Each must say yes separately. Cut away ends it for everyone.' : 'Not enough people here with high pull and trust.');
    });
    if ($('laundryBtn')) $('laundryBtn').addEventListener('click', () => {
      const who = laundryWho();
      showExtra(who ? who + ' is at the dryer.' : 'The laundry is empty.');
    });
    act.addEventListener('input', growInput);
    act.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !thumbs()) { e.preventDefault(); if (!$('send').disabled) go(); }
    });
    ['wheel', 'touchmove'].forEach((ev) => logEl.addEventListener(ev, () => { if (busy) userScrolled = true; }, { passive: true }));
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), (b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
    $('clockChip').addEventListener('click', () => setTab('campus'));
    $('pcLook').addEventListener('input', () => { born.own = str($('pcLook').value, 200); renderForm(); });
    $('pcName').addEventListener('input', () => { if (!$('lookWarn').hidden) renderForm(); });
    $('idMake').addEventListener('click', bornPortrait);
    $('mugBtn').addEventListener('click', () => queuePicture({ kind: 'mug' }));
    $('mugKeep').addEventListener('click', () => { state.faces.me = pcLook(); save(); renderMug(); });
    $('mText').addEventListener('change', () => { state.settings.textModel = $('mText').value; saveSettings(); renderSettings(); });
    $('rivalBtn').addEventListener('click', askRival);
    $('mImage').addEventListener('change', () => { state.settings.imageModel = $('mImage').value; saveSettings(); renderSettings(); });
    const pick = (id, key) => $(id).addEventListener('change', () => { state.settings[key] = $(id).value; saveSettings(); renderSettings(); });
    pick('mScene', 'sceneModel'); pick('mVoice', 'voice'); pick('mVoiceModel', 'voiceModel');
    $('mVol').addEventListener('input', () => { state.settings.volume = Number($('mVol').value); Sound.volume(); });
    $('mVol').addEventListener('change', saveSettings);
    $('mRead').addEventListener('change', () => { state.settings.read = $('mRead').checked; saveSettings(); if (!state.settings.read) Voice.stop(); });
    $('mLike').addEventListener('change', () => { state.settings.like = $('mLike').checked; saveSettings(); });
    $('mNote').addEventListener('change', () => {
      const t = str($('mNote').value, 240), good = noteOk(t), n = $('mNoteLine');
      n.className = good ? 'note' : 'note warn';
      n.textContent = good ? 'Sent with every move until you clear it. It can’t change the rules on who can be in a scene.' : 'Good Standing can’t send that note. Everyone in a scene is an adult.';
      if (good) { state.note = t; save(); if (state.pc) renderComposer(); }
    });
    $('sndBtn').addEventListener('click', Sound.toggle);
    $('hideBtn').addEventListener('click', hideGame);
    $('coverClose').addEventListener('click', showGame);
    wireWants();
    $('mStyleText').addEventListener('input', () => { state.settings.styleText = str($('mStyleText').value, 240); });
    $('mStyleText').addEventListener('change', () => { saveSettings(); renderSettings(); });
    $('lookSave').addEventListener('click', saveLook);
    $('saveDown').addEventListener('click', downloadSave);
    ['saveUp', 'loadBtn'].forEach((id) => $(id).addEventListener('click', () => $('saveFile').click()));
    $('saveFile').addEventListener('change', () => { const f = $('saveFile').files[0]; if (f) loadSaveFile(f); $('saveFile').value = ''; });
    $('wipeAsk').addEventListener('click', () => { $('wipeConfirm').hidden = false; $('wipeAsk').disabled = true; });
    $('wipeNo').addEventListener('click', () => { $('wipeConfirm').hidden = true; $('wipeAsk').disabled = false; });
    $('wipeYes').addEventListener('click', () => { $('wipeConfirm').hidden = true; $('wipeAsk').disabled = false; wipe(); });
  }
