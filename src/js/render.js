  /* ---------- rendering ---------- */
  let toolNote = '', editing = 0;
  function show(phase) {
    state.phase = phase; app.dataset.phase = phase;
    $('title').hidden = phase !== 'title'; $('create').hidden = phase !== 'create'; $('play').hidden = phase !== 'play';
    scenery();
  }
  /* the room behind the page, and what it sounds like */
  function scenery() {
    /* the wants sheet is read behind a closed door */
    if ($('wantsSheet').open) { Backdrop.set({ back: 'house', level: 1, door: '#ffb6ca' }); Sound.at('room'); return; }
    if (state.phase !== 'play' || !state.pc) { Backdrop.set({ back: state.phase === 'create' ? 'house' : 'title', level: 0 }); Sound.at('title'); return; }
    const near = state.scene && personById(state.scene.who), back = placeNow().back;
    Backdrop.set({ back: back, level: levelNow(), door: near ? doorOf(near) : '' }); Sound.at(near ? 'room' : back);
  }
  function pips(host, n, max) { host.textContent = ''; host.setAttribute('role', 'img'); host.setAttribute('aria-label', n + ' of ' + max); for (let i = 0; i < max; i++) host.append(el('i', i < n ? 'on' : '')); }
  function anchorScroll() {
    if (tab !== 'story') return;
    const a = logEl.querySelector('[data-anchor]');
    const max = logEl.scrollHeight - logEl.clientHeight;
    logEl.scrollTop = a ? Math.min(Math.max(0, a.offsetTop - 10), max) : 0;
  }
  function anchorAt(n) { logEl.querySelectorAll('[data-anchor]').forEach((x) => x.removeAttribute('data-anchor')); if (n) n.setAttribute('data-anchor', '1'); }
  /* story text in paragraphs, spoken lines a little brighter. Built from text nodes, never from HTML */
  const QUOTED = /(\u201c[^\u201d]*(?:\u201d|$)|"[^"]*(?:"|$))/;
  function prose(host, text) {
    const paras = String(text).split(/\n+/).map((t) => t.trim()).filter(Boolean);
    paras.forEach((para, n) => {
      /* a paragraph that hasn't changed stays where it is while the rest arrives */
      const old = host.children[n]; if (old && old.textContent === para) return;
      const p = el('p'); p.dir = 'auto';
      para.split(QUOTED).forEach((b, i) => { if (b) p.append(i % 2 ? el('span', 'said', b) : document.createTextNode(b)); });
      if (old) old.replaceWith(p); else host.append(p);
    });
    while (host.children.length > paras.length) host.lastChild.remove();
  }
  function lastReply() {
    for (let i = state.log.length - 1; i >= 0; i--) { const e = state.log[i]; if (e.t === 'gm') return e; if (e.t === 'you' || e.t === 'roll') return null; }
    return null;
  }
  const btn = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', on); return b; };
  function doorLine(e) {
    const p = personById(e.who), n = el('div', 'door' + (e.open ? ' open' : ''));
    n.append(el('p', '', e.open ? 'The door closes' : 'The door opens again'));
    if (e.open) n.append(el('p', 'fine', 'You and ' + (p ? firstName(p) : 'company') + ', alone. Nothing outside needs you.'));
    return n;
  }
  function bondLine(e) {
    const p = personById(e.who), n = el('p', 'bond'); n.dir = 'auto';
    const f = tinyFace(p); if (f) n.append(f);
    const w = el('span'); w.append(el('b', '', p ? firstName(p) + '. ' : ''), document.createTextNode(e.text + (e.why ? ' ' + e.why + '.' : ''))); n.append(w);
    return n;
  }
  function editBox(e) {
    const box = el('div', 'edit'), ta = el('textarea', 'in'), note = el('p', 'note warn'); note.hidden = true;
    ta.value = e.text; ta.dir = 'auto'; ta.id = 'editText'; ta.maxLength = 4000; ta.setAttribute('aria-label', 'Edit this reply');
    const done = btn('primary', 'Save', async () => {
      const text = ta.value.trim().slice(0, 4000), life = state; if (!text) return;
      done.disabled = true; let v;
      try { v = await checkEdit(text, !!e.priv); } catch (err) { v = ''; note.textContent = ERR[err && err.code] || ERR.upstream_error; }
      done.disabled = false; if (state !== life) return;
      if (v !== 'clear') { if (v) note.textContent = v === 'unknown' ? 'The check on this text gave no clear answer. Try again.' : 'Good Standing can\u2019t keep that. ' + (FIX[v] || FIX.unknown); note.hidden = false; return; }
      editing = 0; rewriteReply(e.id, text); render();
    });
    box.append(ta, note, el('div', 'actions'));
    box.lastChild.append(done, btn('ghost', 'Cancel', () => { editing = 0; renderLog(); }));
    requestAnimationFrame(() => { ta.style.height = Math.min(ta.scrollHeight + 4, 520) + 'px'; });
    return box;
  }
  /* one entry of the log, on its own */
  function logLine(e) {
    if (e.t === 'gm') { const n = el('div', 'gm'); prose(n, e.text); return n; }
    if (e.t === 'you') { const n = el('p', 'you', e.text); n.dir = 'auto'; return n; }
    return e.t === 'roll' ? rollResult(e) : e.t === 'door' ? doorLine(e) : e.t === 'bond' ? bondLine(e) : e.t === 'turn' ? turnLine(e) : el('p', 'sys', e.text);
  }
  function renderLog() {
    const keep = focusKeep();
    logEl.textContent = '';
    let anchor = null, from = 0;
    /* while two replies stand next to each other, everything the latest one added is shown there */
    const pics = state.settings.pics !== 'off', paired = pairOpen(), upto = paired ? JSON.parse(takes.before).log.length : state.log.length;
    /* a private scene stands alone: only what has happened since the door closed */
    if (state.scene) for (let i = state.log.length - 1; i >= 0; i--) if (state.log[i].t === 'door') { from = i; break; }
    state.log.slice(from, Math.max(from, upto)).forEach((e) => {
      if (e.t === 'gm' && e.pic && pics) logEl.append(pictureFigure(e));
      const n = e.t === 'gm' && editing === e.id && !busy ? editBox(e) : logLine(e);
      if (e.t === 'you' || e.t === 'roll' || (e.t === 'door' && e.open)) anchor = n;
      logEl.append(n);
    });
    if (paired) { const two = pairView(''); logEl.append(two); anchor = two.lastChild; }
    if (state.pending && !busy && !paired) logEl.append(rollCard(state.pending));
    if (jarShows() && !paired) { anchor = jarCard(); logEl.append(anchor); }
    if (state.lastRequest && !busy) {
      const f = el('div', 'fault'); f.setAttribute('role', 'alert');
      f.append(el('p', '', faultMsg || 'That last move never got an answer.'));
      const again = btn('ghost', 'Try again', () => runTurn(state.lastRequest)); again.id = 'retryBtn';
      const row = el('div', 'actions'); row.append(again);
      if (past.length && MOVE.test(state.lastRequest)) row.append(btn('ghost', 'Take the move back', undo));
      f.append(row); logEl.append(f);
    }
    if (!busy && !editing) { const t = el('div', 'tools'); t.id = 'tools'; logEl.append(t); renderTools(); }
    anchorAt(anchor);
    if (!keep()) anchorScroll();
  }
  /* what can be done with the latest reply */
  function renderTools() {
    const host = $('tools'); if (!host) return;
    host.textContent = '';
    if (pairOpen()) return;
    /* two groups, so a narrow screen breaks the row between them: what the reply is, and what to do with it */
    const e = state.lastRequest ? null : lastReply(), line = el('div', 'toolrow'), one = el('div', 'toolrow'), row = el('div', 'toolrow');
    if (canTake() && takes.list.length > 1) {
      const sw = el('div', 'takes'), at = takes.at, n = takes.list.length;
      const back = btn('tool', '\u2039', () => showTake(at - 1)), next = btn('tool', '\u203a', () => showTake(at + 1));
      back.setAttribute('aria-label', 'Earlier take'); next.setAttribute('aria-label', 'Later take'); back.disabled = at < 1; next.disabled = at > n - 2;
      sw.append(back, el('span', '', (at + 1) + ' of ' + n), next); one.append(sw);
    }
    if (e && canTake() && takes.list.length < TAKE_CAP) one.append(btn('tool', 'Another take', () => anotherTake()));
    /* once one more take wasn't enough either. Before that it is offered under More, next to the choice of model */
    if (e && takes && takes.list.length > 1 && canPair()) one.append(btn('tool', 'Another model', askRival));
    if (e) row.append(btn('tool', 'Edit', () => { editing = e.id; renderLog(); const t = $('editText'); if (t) t.focus(); }));
    if (past.length && !state.lastRequest) row.append(btn('tool', 'Undo', undo));
    /* what is intimate is never read aloud, by any voice */
    if (e && apiKey && Voice.may(e)) { const s = Voice.entry() === e.id ? Voice.status() : 'off'; row.append(btn('tool', { off: 'Listen', wait: 'Loading', on: 'Pause', held: 'Resume' }[s], () => Voice.toggle(e))); }
    if (e && momentOf() !== branched) row.append(btn('tool', 'Branch', branchLife));
    [one, row].forEach((r) => { if (r.children.length) line.append(r); });
    if (line.children.length) host.append(line);
    if (rival && e && canPair()) host.append(rivalBox());
    if (takes && takes.offer && canTake()) host.append(rivalOffer());
    if (!localOK && !keepsNothing) { const n = el('p', 'note warn', 'This browser has no room left, so your latest moves aren\u2019t saved. Under More, delete a life you\u2019re done with or download this one.'); n.setAttribute('role', 'alert'); host.append(n); }
    if (lifeNote) { const n = el('p', 'note', lifeNote); n.setAttribute('role', 'status'); host.append(n); }
    const word = Safe.aside(); if (word) host.append(word);
    if (toolNote) { const n = el('p', 'note warn', toolNote); n.setAttribute('role', 'alert'); host.append(n); }
    if (e && !rival && unkept()) host.append(keepHint());
    else if (e && !rival && !gapAsked && !state.scene && state.settings.pics !== 'off' && myGaps().length) host.append(gapHint());
  }
  function renderComposer() {
    const act = $('act'), send = $('send'), sugg = $('sugg'), closer = $('closer'), leave = $('leave'), p = state.scene && personById(state.scene.who);
    const stuck = !!state.lastRequest && !busy && state.lastRequest.indexOf('[PLAYER] ') !== 0;
    const paired = pairOpen(), dared = jarShows() && !!state.jar.on, locked = busy || !!state.pending || stuck || paired || dared, free = !locked && !state.lastRequest;
    act.disabled = locked;
    act.placeholder = jarBusy() ? 'One moment' : dared && !busy ? 'Answer the Jar first' : busy ? (p ? 'Wait for ' + pro(p).o : 'The game master is writing') : paired ? 'Keep one of the two first' : state.pending ? 'Roll the dice first' : stuck ? 'Try the last move again first' : p ? 'What do you do, or say?' : 'What do you do?';
    send.textContent = busy && ctl ? 'Stop' : 'Act';
    send.classList.toggle('stop', busy && !!ctl);
    send.disabled = busy ? !ctl : locked;
    sugg.textContent = ''; closer.textContent = ''; leave.textContent = '';
    if (p) {
      if (free) [['linger', 'Linger'], ['further', 'Go further'], ['lead', 'Let ' + pro(p).o + ' lead']].forEach((x) => { const b = btn('', x[1], () => paceScene(x[0])); b.dataset.pace = x[0]; sugg.append(b); });
      const cut = btn('cut', 'Cut away', cutAway); cut.id = 'cutBtn'; leave.append(cut);
    } else if (free) {
      if (jarHere()) { const b = btn('jarbtn', 'Dare Jar', openJar); b.id = 'jarBtn'; b.prepend(jarIcon()); sugg.append(b); }
      state.suggestions.forEach((s) => { const b = btn('', s, () => playerAct(s)); b.dir = 'auto'; sugg.append(b); });
      const more = btn('plain', 'Carry on', carryOn); more.id = 'carryBtn'; sugg.append(more);
      const w = closeWith();
      if (w) { const b = btn('alone', 'Be alone with ' + firstName(w), () => beginPrivate(w)); b.id = 'closeBtn'; const f = tinyFace(w); if (f) b.prepend(f); closer.append(paintDoor(b, w)); }
    }
    if (closeNote) { const n = el('p', 'note warn', closeNote); n.setAttribute('role', 'alert'); closer.append(n); }
    if (state.note && !p) {
      const c = el('p', 'chip'); c.append(el('span', '', 'Note: ' + state.note)); c.firstChild.dir = 'auto';
      const x = btn('', 'Clear', () => { state.note = ''; save(); render(); }); x.setAttribute('aria-label', 'Clear the note to the game master'); c.append(x); closer.append(c);
    }
  }
  function growInput() { const act = $('act'); act.style.height = ''; if (act.value) act.style.height = Math.min(act.scrollHeight + 2, 150) + 'px'; }
  function renderHud() {
    const pc = state.pc, w = state.world, p = state.scene && personById(state.scene.who), at = nowAt(), big = isBig(at) && !p;
    $('placeName').hidden = false; $('placeName').textContent = p ? firstName(p) : cap(w.spot.replace(/^the /i, ''));
    const chip = $('clockChip'); chip.hidden = false; chip.disabled = !!p; chip.classList.toggle('big', big);
    const week = at.over ? 'After term' : 'Week ' + at.week.n, hour = big ? 'Big night' : at.slot.name;
    chip.textContent = ''; if (p) chip.append(w.spot); else chip.append(el('b', '', week), hour);
    if (p) chip.removeAttribute('aria-label'); else chip.setAttribute('aria-label', week + '. ' + hour + '. Open the campus');
    pips($('hudEnergy'), pc.energy, pc.energyMax); $('hudEnergy').classList.toggle('low', pc.energy <= 1);
    pips($('hudRumour'), pc.rumour, RUMOUR_MAX); pips($('hudScrutiny'), pc.scrutiny, SCRUTINY_MAX);
    $('hudCash').textContent = String(pc.cash);
    scenery();
  }
  function renderLedger() {
    const pc = state.pc;
    $('lgName').textContent = pc.name;
    $('lgClass').textContent = pc.originName + '. ' + pc.callingName + '.';
    fill($('lgStats'), STATS, (s) => { const tr = el('tr'); const th = el('th', '', cap(s)); th.scope = 'row'; tr.append(th, el('td', 'v', sign(pc.stats[s])), el('td', '', STAT_NOTE[s])); return tr; });
    fill($('lgCarry'), ['Energy ' + pc.energy + ' of ' + pc.energyMax, 'Rumour ' + pc.rumour + ' of ' + RUMOUR_MAX, 'Scrutiny ' + pc.scrutiny + ' of ' + SCRUTINY_MAX, 'Cash ' + pc.cash], (t) => el('li', '', t));
    $('lgPerk').textContent = pc.perk;
    fill($('lgCond'), pc.conditions, (t) => el('li', '', t), 'None');
    fill($('lgGear'), pc.gear, (t) => el('li', '', t), 'Nothing but your hands');
    renderMug();
  }
  function renderJob() {
    renderTale();
    $('jbTitle').textContent = state.job ? state.job.title : 'Nothing on the go';
    $('jbObj').textContent = state.job ? state.job.objective : 'Something will come up. In this house it usually knocks.';
    $('jbRecord').start = state.lines;
    fill($('jbRecord'), state.chronicle.slice().reverse(), (t) => { const li = el('li', '', t); li.dir = 'auto'; return li; }, 'Nothing on the record yet');
    fill($('jbDone'), state.jobsDone, (j) => el('li', '', j.title + (j.status === 'done' ? ', done' : ', fell through')), 'None yet');
  }
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k])); if (text != null) n.textContent = text; return n; };
  /* the rooms of the house from the roof down, two to a floor where there are two */
  const HOUSE_PLAN = ['greenhouse', 'rooms', 'common', 'laundry', 'quorum', 'bathhouse', 'tunnels'];
  /* the Campus tab: the week, what the hour does to a roll, and where one can go. Below them is the canon, the same words the game master reads */
  function renderCampus() {
    const at = nowAt(), lvl = levelNow(), w = state.world, line = (host, l) => { const n = $(host); n.textContent = l; };
    line('cpWeek', at.over ? 'After the term' : 'Week ' + at.week.n + ' of ' + WEEKS.length);
    line('cpName', at.over ? 'Nobody has asked you to leave' : at.week.name);
    line('cpNow', at.slot.name + (isBig(at) ? ', and a big night' : '') + '. ' + (at.over ? 'The days go on.' : 'The hour changes in ' + at.left + (at.left === 1 ? ' scene.' : ' scenes.'))
      + (lvl !== (isBig(at) ? 3 : at.slot.level) ? ' Where you are it plays ' + (placeNow().off > 0 ? 'later' : 'earlier') + ' than the clock says.' : ''));
    fill($('cpClauses'), clausesNow().slice().reverse(), (t, i) => el('li', i ? '' : 'now', t));
    fill($('cpTable'), [0, 1, 2, 3], (i) => {
      const tr = el('tr', i === lvl ? 'now' : ''), th = el('th', '', cap(LEVEL[i].replace(/^(by|in the|at|on a) /, '')) + (i === lvl ? ' (here, now)' : '')); th.scope = 'row';
      tr.append(th, el('td', 'n', sign(MISCHIEF_MOD[i])), el('td', 'n', sign(FOCUS_MOD[i]))); return tr;
    });
    const room = (k) => {
      const p = PLACES[k], here = k === w.place, open = isOpen(k), n = el('li', here ? 'here' : open ? '' : 'shut'); n.dataset.place = k; n.dataset.back = p.back;
      n.append(el('b', '', p.name), el('span', '', here ? 'You are here' : open ? 'Open' : at.week.n < (p.from || 1) ? 'Locked' : 'Shut now'), el('p', '', p.line)); return n;
    };
    fill($('cpHouse'), HOUSE_PLAN, room); fill($('cpOut'), Object.keys(PLACES).filter((k) => HOUSE_PLAN.indexOf(k) < 0), room);
  }
  function codex(host, rows) { host.textContent = ''; rows.forEach((r) => host.append(el('dt', '', r[0]), el('dd', '', r[1]))); }
  function seg(host, name, options, value, onPick) {
    const had = host.contains(document.activeElement);
    host.textContent = '';
    options.forEach((o) => {
      const lab = el('label', o[0] === value ? 'on' : '');
      const inp = el('input'); inp.type = 'radio'; inp.name = name; inp.value = o[0]; inp.id = name + '-' + o[0]; inp.checked = o[0] === value;
      inp.addEventListener('change', () => { if (inp.checked) onPick(o[0]); });
      lab.append(inp, document.createTextNode(o[1])); host.append(lab);
    });
    if (had) { const on = host.querySelector('input:checked'); if (on) on.focus({ preventScroll: true }); }
  }
  const storyLabel = (m) => m.name + (m.unc ? ', uncensored' : '') + (m.play ? ', role-play' : '') + ', $' + replyUsd(m).toFixed(4) + ' a reply' + (m.away ? ', not private' : '');
  const storySort = (a, b) => (b.unc - a.unc) || (a.away - b.away) || (b.play - a.play) || (replyUsd(a) - replyUsd(b));
  const setMark = (id, value) => { const n = $(id); if (document.activeElement !== n) n.value = value; };
  function renderSettings() {
    const S = state.settings, set = (k) => (v) => { S[k] = v; saveSettings(); renderSettings(); if (state.phase === 'play' && state.pc) { renderLog(); renderComposer(); } };
    seg($('cTone'), 'cTone', TONES, S.tone, set('tone'));
    seg($('mTone'), 'mTone', TONES, S.tone, set('tone'));
    seg($('mPics'), 'mPics', PICS, S.pics, set('pics'));
    seg($('mSpeed'), 'mSpeed', SPEEDS, S.speed, set('speed'));
    seg($('mStyle'), 'mStyle', STYLES, S.styleText === STYLE[S.style] ? S.style : '', (v) => { S.style = v; S.styleText = STYLE[v]; saveSettings(); renderSettings(); });
    setMark('mStyleText', S.styleText); setMark('mNote', state.note); setMark('mVol', String(S.volume));
    $('mRead').checked = S.read; $('mLike').checked = S.like;
    const st = $('mText'), sc = $('mScene'), si = $('mImage'), vm = $('mVoiceModel');
    if (models.loaded && !models.drawn) {
      const story = models.text.slice().sort(storySort);
      fillSelect(st, story, storyLabel, S.textModel); fillSelect(sc, story, storyLabel, S.sceneModel);
      fillSelect(si, models.image.slice().sort(uncFirst), imgLabel, S.imageModel);
      fillSelect(vm, models.voice.slice().sort((a, b) => a.inUsd - b.inUsd), (m) => m.name + ', $' + (m.inUsd * 1500 / 1e6).toFixed(3) + ' a reply' + (m.away ? ', not private' : ''), S.voiceModel);
      models.drawn = true;
    } else if (!st.options.length) { [st, sc, si, vm].forEach((n) => fillSelect(n, [], null, '')); }
    else if (models.drawn) {
      const put = (n, list, v) => { n.value = byId(list, v) ? v : ''; };
      put(st, models.text, S.textModel); put(sc, models.text, S.sceneModel); put(si, models.image, S.imageModel); put(vm, models.voice, S.voiceModel);
    }
    const voices = voicesOf(voiceModel()), vs = $('mVoice'), key = voiceModel() + voices.length;
    if (vs.dataset.key !== key) { vs.dataset.key = key; vs.textContent = ''; const a = el('option', '', 'Auto'); a.value = ''; vs.append(a); voices.forEach((v) => { const o = el('option', '', voiceLabel(v)); o.value = v; vs.append(o); }); }
    vs.value = voices.indexOf(S.voice) >= 0 ? S.voice : '';
    const explicit = S.tone === 'explicit';
    const tm = byId(models.text, textModel()), nm = imageSpec(imageModel(''));
    const cost = (m) => m.name + ', about $' + m.usd + ' a picture';
    $('mTextNote').textContent = !models.loaded ? 'Using Venice\u2019s default model. The full list appears once Venice can be reached.'
      : 'Now using ' + (tm ? tm.name : textModel()) + (tm ? ', about $' + replyUsd(tm).toFixed(4) + ' a reply once the story is long' : '') + '.' + (tm ? storyWarn(tm) : '') + (explicit && tm && !tm.unc ? ' Pick one marked uncensored.' : '');
    $('rivalBtn').disabled = !canPair();
    $('rivalNote').textContent = canPair() ? 'The two replies then stand next to each other, and you keep one.' : models.loaded ? 'You can do this right after a move, up to three takes of a reply.' : 'The other models appear once Venice can be reached.';
    const v = byId(models.voice, voiceModel());
    $('mReadNote').textContent = 'About $' + voiceUsd().toFixed(3) + ' for a long reply' + (v ? ' with ' + v.name : '') + '. Listen, under any reply, reads just that one.' + (v && v.away ? ' Venice passes the text on to another company, without your name.' : '');
    $('mPicsNote').textContent = 'People, places and mood. Everyone in a picture is dressed, in every tone.';
    $('mImageNote').textContent = !models.loaded ? 'Using Venice\u2019s default picture models. The lists appear once Venice can be reached.'
      : 'Pictures use ' + cost(nm) + '. ' + (nm.away ? nm.name + ' passes through Venice to another company, without your name. ' : '') + 'To find the model you like, tap Edit on any picture, then Try on 4 models.';
    $('mLike').disabled = models.loaded && !nm.twin;
    $('mLikeNote').textContent = models.loaded && !nm.twin ? nm.name + ' can’t work from portraits, so pictures go by the written looks alone. Seedream V5.5 can.'
      : 'So a face stays the same face. ' + (nm.twin ? 'With ' + nm.name + ' a scene then costs about ' + money(likeUsd(nm.twin, 0)) + ', plus ' + money(nm.twin.each) + ' for each person drawn from a portrait. ' : '') + 'Someone who keeps turning up gets a portrait first, once.';
    renderSpend(); if (state.phase === 'create') renderForm();
  }
  function renderSaveNote() {
    const n = $('saveNote'); if (!n) return; Safe.show();
    n.textContent = localOK ? (Safe.on ? 'Saved in this browser after every scene, and in your safe a few seconds later. A file you download is a copy for yourself. One you load opens beside the lives you have.'
      : 'Saved in this browser after every scene, pictures included. Download a save to move this life to another device. A file you load opens beside the lives you have.')
      : keepsNothing ? (inViewer ? 'This viewer won\u2019t keep a save, and may block the download too.' + ELSEWHERE : 'This browser won\u2019t keep a save. Download one before you close the page, and load it on the title screen next time.') : 'This browser has no room left, so your latest moves aren\u2019t saved. Delete a life you\u2019re done with, or download this one.';
  }
  function renderTitle() {
    const ok = $('adult').checked && !!apiKey && reach !== 'blocked', back = !!(stored && stored.pc);
    $('newBtn').disabled = $('loadBtn').disabled = !ok;
    $('newBtn').className = back ? 'ghost' : 'primary';
    $('title').classList.toggle('ready', back && ok);
    const c = $('contBtn');
    c.hidden = !back;
    if (back) { c.disabled = !ok || Safe.looking(); c.textContent = 'Continue as ' + stored.pc.name; }
    $('contNote').hidden = !back; $('contNote').textContent = back ? whereText(stored, 'Scene ') : '';
    $('titleNote').textContent = (!apiKey ? 'Save a Venice API key above to begin. ' : '') + (back ? 'A new life starts beside the one you have. ' : '') + 'The game master and the pictures run on your Venice key. Adults only: everyone in a sexual scene is an adult, and no real people.';
    /* lives from the starter are still here, and "gone" would be the wrong thing to think */
    const old = olderLives(), one = old === 1;
    if (old) $('titleNote').textContent += ' ' + (one ? 'A life' : old + ' lives') + ' from the first starter, which played in another city, ' + (one ? 'is' : 'are') + ' still kept in this browser. This build can’t open ' + (one ? 'it' : 'them') + ', and leaves ' + (one ? 'it' : 'them') + ' alone.';
    renderLives(); renderWhere(); Safe.show();
  }
  function render() {
    renderSettings(); renderKey(); renderWantsLine();
    if (state.phase !== 'play' || !state.pc) {
      $('clockChip').hidden = true; $('placeName').hidden = true; renderTitle(); scenery(); return;
    }
    /* the story comes after what stands above and below it: it scrolls to the new reply, and that depends on the room they leave */
    renderHud(); renderComposer(); renderLog(); renderPeople(); renderLedger(); renderJob(); renderCampus(); renderSaveNote(); if (tab === 'more') renderLives();
  }
  function setTab(t) {
    if (state.scene && t !== 'story') return;
    tab = t;
    ['story', 'people', 'ledger', 'campus', 'more'].forEach((n) => { $('view-' + n).hidden = n !== t; $('tab-' + n).setAttribute('aria-selected', String(n === t)); });
    $('composer').hidden = t !== 'story';
    if (t === 'story') anchorScroll(); else { if (t === 'people') renderPeople(true); if (t === 'more') renderLives(); $('view-' + t).scrollTop = 0; }
  }
