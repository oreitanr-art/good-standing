  /* ---------- the People tab ---------- */
  const openCards = new Set();
  let draft = null, draftNote = '', draftBusy = false, looking = null;
  function smallField(label, id, value, max, hint) {
    const f = el('div', 'field'), l = el('label', '', label), i = el('input', 'in'); l.htmlFor = i.id = id; i.type = 'text'; i.maxLength = max; i.value = value || ''; i.autocomplete = 'off'; i.dir = 'auto'; if (hint) i.placeholder = hint;
    f.append(l, i); return f;
  }
  function setPerson(id, change) { everywhere((s) => { const p = s.contacts.find((x) => x.id === id); if (p) change(p); }); }
  function factRow(p, f) {
    const li = el('li', f.pin ? 'pin' : ''); li.append(el('span', '', f.t)); li.firstChild.dir = 'auto';
    const row = el('div', 'mini');
    row.append(btn('tool', f.pin ? 'Unpin' : 'Pin', () => { setPerson(p.id, (x) => { x.facts.forEach((y) => { if (y.id === f.id) y.pin = f.pin ? 0 : 1; }); }); renderPeople(true); }),
      btn('tool', 'Edit', () => {
        const i = el('input', 'in'); i.type = 'text'; i.maxLength = 160; i.value = f.t; i.dir = 'auto'; i.setAttribute('aria-label', 'Edit what ' + pro(p).s + ' remembers');
        const keep = () => { const t = str(i.value, 160); if (t && !underage(t)) setPerson(p.id, (x) => { x.facts.forEach((y) => { if (y.id === f.id) { y.t = t; y.by = 'you'; } }); }); renderPeople(true); };
        i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); keep(); } });
        li.textContent = ''; li.append(i, btn('tool', 'Save', keep)); i.focus();
      }),
      btn('tool', 'Forget', () => { setPerson(p.id, (x) => { x.facts = x.facts.filter((y) => y.id !== f.id); }); renderPeople(true); }));
    li.append(row); return li;
  }
  function personCard(p) {
    const face = faceNode(p, 'Portrait of ' + p.name, true), box = el('article', 'who' + (face ? '' : ' plain')), words = el('div', 'words'), P = pro(p), open = openCards.has(p.id); box.dataset.id = p.id;
    paintDoor(box, p); if (face) { const f = el('div', 'face'); f.append(face); box.append(f); }
    const h = el('h3', '', p.name); h.dir = 'auto'; words.append(h);
    const role = el('p', 'role', [p.age ? String(p.age) : '', p.note].filter(Boolean).join('. ')); role.dir = 'auto'; if (role.textContent) words.append(role);
    words.append(el('p', 'stand', standing(p)));
    if (p.why) { const y = el('p', 'why', p.why + '.'); y.dir = 'auto'; words.append(y); }
    const more = btn('tool', open ? 'Less' : 'More about ' + P.o, () => { if (open) openCards.delete(p.id); else openCards.add(p.id); renderPeople(true); });
    more.setAttribute('aria-expanded', String(open)); words.append(more); box.append(words);
    if (!open) return box;
    const deep = el('div', 'deep'), dl = el('dl');
    [['Manner', p.manner], ['Wants', p.want], ['Holds to', p.wont]].forEach((r) => { if (r[1]) { const d = el('dd', '', r[1]); d.dir = 'auto'; dl.append(el('dt', '', r[0]), d); } });
    if (dl.children.length) deep.append(dl);
    const theirs = storyPart(p); if (theirs) deep.append(theirs);
    if (!p.lock) deep.append(looksPart(p));
    if (p.lock) deep.append(el('p', 'note', 'On record as under ' + PARTNER_AGE + ', or described as young. Nothing romantic can happen with ' + P.o + ', and that can’t be changed.'));
    else if (!p.age) {
      const f = smallField('Age', 'age-' + p.id, '', 3, ''), i = f.lastChild; i.inputMode = 'numeric';
      const n = el('p', 'note', 'Not on record, so nothing romantic can happen yet. It has to be ' + PARTNER_AGE + ' or more.');
      deep.append(f, btn('ghost', 'Set age', () => { const a = readAge(i.value); if (a < PARTNER_AGE) { n.textContent = 'Only ' + PARTNER_AGE + ' or more.'; n.className = 'note warn'; i.focus(); return; } setPerson(p.id, (x) => { x.age = a; x.look = withAge(x.look, a); }); renderPeople(true); }), n);
    }
    deep.append(el('h4', '', 'What ' + P.s + ' ' + verb(p, 'remembers', 'remember')));
    const ul = el('ul', 'facts'); fill(ul, p.facts, (f) => factRow(p, f), 'Nothing yet.'); deep.append(ul);
    const add = smallField('Add something', 'add-' + p.id, '', 160, 'You said you’d come back for the coat'), ai = add.lastChild, an = el('p', 'note warn'); an.hidden = true;
    const put = () => {
      const t = str(ai.value, 160); if (!t) { ai.focus(); return; }
      if (underage(t)) { an.textContent = 'Good Standing can’t keep that one. It mentions someone under 18.'; an.hidden = false; return; }
      const id = newId('f');
      setPerson(p.id, (x) => { const f = recall(x, t, 'you'); if (f) f.id = id; }); ai.blur(); renderPeople(true);
    };
    ai.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); put(); } });
    deep.append(add, btn('ghost', 'Add', put), an);
    const vs = voicesOf(voiceModel());
    if (vs.length) {
      const f = el('div', 'field'), l = el('label', '', 'Voice'), s = el('select', 'in'); l.htmlFor = s.id = 'vo-' + p.id;
      const a = el('option', '', 'Auto'); a.value = ''; s.append(a); vs.forEach((v) => { const o = el('option', '', voiceLabel(v)); o.value = v; s.append(o); }); s.value = vs.indexOf(p.voice) >= 0 ? p.voice : '';
      s.addEventListener('change', () => setPerson(p.id, (x) => { x.voice = s.value; })); f.append(l, s); deep.append(f);
    }
    box.append(deep); return box;
  }
  /* how they look: the line every picture and scene goes by, and their portrait */
  function looksPart(p) {
    const box = el('div', 'looksbox'), P = pro(p), k = 'f' + p.id; box.append(el('h4', '', 'How ' + P.s + ' ' + verb(p, 'looks', 'look')));
    if (looking && looking.id === p.id) { box.append(looksForm(p, looking)); return box; }
    const line = el('p', '', p.look ? cap(p.look) + '.' + (p.wear ? ' Usually in ' + p.wear + '.' : '') : 'Nothing on record yet.'), open = p.cast ? [] : lookLacks(p.look, p.pro), row = el('div', 'mini');
    line.dir = 'auto'; box.append(line);
    if (open.length) box.append(el('p', 'note', 'Still open: ' + open.join(', ') + '. The story or ' + P.p + ' first picture settles that, once.'));
    row.append(btn('tool', 'Change', () => { looking = { id: p.id, look: p.look, wear: p.wear, note: '' }; renderPeople(true); const t = $('lk-look'); if (t) t.focus(); }));
    if (p.cast && p.mine) row.append(btn('tool', 'Back to the original', () => { const c = castBy(p.cast); setPerson(p.id, (x) => { x.mine = 0; x.look = c.look; x.wear = c.wear; }); renderPeople(true); }));
    box.append(row);
    if (p.cast && !p.mine) return box;
    const work = waiting(k), has = !!state.faces[p.id], old = has && state.faces[p.id] !== p.look, b = btn('ghost', work ? 'Developing' : has ? 'Redo portrait' : 'Make portrait', () => queuePicture({ kind: 'face', id: p.id }));
    b.disabled = work || !apiKey;
    const say = picFail[k] || (work ? 'Venice is making it. It takes a few seconds.' : (old ? 'This portrait shows an earlier look. Keep it if it still fits. ' : '') + (has && !old ? '' : 'A portrait costs about ' + money(imageSpec(imageModel(false, '')).usd || 0) + ' on Venice.')), n = el('p', 'note' + (picFail[k] ? ' warn' : ''), say);
    if (picFail[k]) n.setAttribute('role', 'alert');
    const make = el('div', 'actions'); make.append(b); if (old && !work) make.append(btn('ghost quiet', 'Keep portrait', () => { state.faces[p.id] = p.look; save(); renderPeople(true); }));
    box.append(make); if (say) box.append(n);
    return box;
  }
  function looksForm(p, d) {
    const f = el('div', 'write'), a = el('div', 'field'), l = el('label', '', 'Looks'), t = el('textarea', 'in'), w = smallField('Usual clothes', 'lk-wear', d.wear, WEAR_MAX, ''), row = el('div', 'actions'), go = btn('primary', 'Save looks', keepLook);
    l.htmlFor = t.id = 'lk-look'; t.rows = 4; t.maxLength = LOOK_MAX; t.value = d.look; t.dir = 'auto'; a.append(l, t);
    t.addEventListener('input', () => { d.look = t.value; }); w.lastChild.addEventListener('input', () => { d.wear = w.lastChild.value; });
    const n = el('p', 'note' + (d.note ? ' warn' : ''), d.note || 'Skin, hair, eyes, height, build, bust, glasses, marks. Every picture and scene uses these words.'); n.id = 'lkNote'; if (d.note) n.setAttribute('role', 'alert');
    row.append(go, btn('ghost', 'Cancel', () => { looking = null; renderPeople(true); }));
    f.append(a, w, n, row);
    function keepLook() {
      const made = bodyOf(d.look, d.wear), c = castBy(p.cast);
      if (!made) { d.note = 'Everyone here is clearly an adult. Change what suggests otherwise.'; renderPeople(true); return; }
      setPerson(p.id, (x) => { x.mine = 1; x.look = whoFirst(withAge(made.look, x.age)); x.wear = made.wear; if (!x.look && c) { x.mine = 0; x.look = c.look; x.wear = c.wear; } });
      looking = null; renderPeople(true);
    }
    onEnter(f, keepLook);
    return f;
  }
  /* what the player wrote about a body and its clothes, sorted, or nothing when it reads as young */
  function bodyOf(look, wear) {
    const body = splitLook(look), said = ageSaid(body.look), on = clip([trim(str(wear, WEAR_MAX)).replace(/^(wearing|dressed in|in)\s+/i, ''), body.wear].filter(Boolean).join(', '), WEAR_MAX);
    return underage(look) || underage(on) || (said && said < PARTNER_AGE) ? null : { look: body.look, wear: on };
  }
  function aroundCard(c) {
    const box = el('div', 'unmet'), coming = state.crossing === c.key, away = !isAbout(c);
    const f = el('div', 'face'); f.append(artImg(c.key, '', 'Portrait of ' + c.name));
    paintDoor(box, { cast: c.key }).append(f, el('b', '', c.name), el('span', '', c.note + '.'));
    const b = btn('ghost', away ? 'Arrives in week ' + c.from : coming ? 'On the way' : 'Cross paths', () => {
      everywhere((s) => { s.crossing = c.key; });
      state.events.push(c.name + ' crosses the character’s path in the next scene or two, for a reason of their own. ' + c.name + ', ' + c.age + ', ' + c.pro + '. ' + c.note + '. ' + c.manner + ' Wants: ' + c.want + ' Add them with "contacts_add" when they appear.');
      save(); renderPeople(true);
    });
    b.disabled = coming || away; b.setAttribute('aria-label', away ? c.name + ' arrives in week ' + c.from : (coming ? 'On the way: ' : 'Cross paths with ') + c.name); box.append(b);
    return box;
  }
  function writeForm() {
    const host = $('ppWrite'); host.textContent = '';
    if (!draft) { host.append(btn('ghost', 'Write someone in', () => { const w = wants.who; draft = { body: newDraft(anyPicks(w[0] === 'men' ? 'he' : w[0] === 'nonbinary' ? 'they' : 'she')), soon: true }; draftNote = ''; writeForm(); $('wr-name').focus(); })); host.firstChild.id = 'writeBtn'; return; }
    const f = el('div', 'write');
    f.append(el('h3', '', 'Write someone in'));
    const add = (label, key, max, hint) => { const x = smallField(label, 'wr-' + key, draft[key], max, hint); x.lastChild.addEventListener('input', () => { draft[key] = x.lastChild.value; }); f.append(x); return x.lastChild; };
    add('Name', 'name', 40, '');
    const body = draft.body, card = el('div', 'paper idcard'), mug = el('div', 'mug'), text = el('div', 'idtext'), line = el('p', 'idline'), picks = el('div', 'picks');
    const show = () => { const made = draftLook(body); line.textContent = cap(made.look) + '.' + (made.wear ? ' Usually in ' + made.wear + '.' : ''); mug.textContent = ''; mug.append(photofit(made.look, body.picks)); if (body.mark) body.mark(); };
    line.dir = 'auto'; line.id = 'wrLine'; text.append(el('p', 'formno', 'On file, word for word'), line); card.append(mug, text); f.append(card, picks); lookPicker(picks, 'wr', body, show); show();
    const own = smallField('Anything else, in your own words', 'wr-look', body.own, 200, 'Broken nose, leather apron'); own.lastChild.addEventListener('input', () => { body.own = own.lastChild.value; show(); }); f.append(own);
    add('Who they are', 'note', 90, 'Keeps the pawnshop in town'); add('Manner', 'manner', 160, 'Quiet until you are wrong about something');
    add('What they want', 'want', 160, ''); add('What they won’t do', 'wont', 160, '');
    const c = el('label', 'check'), ci = el('input'); ci.type = 'checkbox'; ci.checked = draft.soon; ci.addEventListener('change', () => { draft.soon = ci.checked; }); c.append(ci, el('span', '', 'Bring them in soon')); f.append(c);
    const n = el('p', 'note' + (draftNote ? ' warn' : ''), draftNote || 'An invented adult. The text model reads this once before they can appear.'); n.id = 'wrNote'; if (draftNote) n.setAttribute('role', 'alert'); f.append(n);
    const row = el('div', 'actions'), go = btn('primary', draftBusy ? 'Checking' : 'Add them', saveDraft); go.id = 'wrSave'; go.disabled = draftBusy;
    row.append(go, btn('ghost', 'Cancel', () => { draft = null; draftNote = ''; writeForm(); })); f.append(row);
    onEnter(f, () => { if (!draftBusy) saveDraft(); });
    host.append(f);
  }
  async function saveDraft() {
    const d = draft, a = d.body.picks.age, made = draftLook(d.body), said = ageSaid(d.body.own), say = (t) => { draftNote = t; writeForm(); };
    if (!str(d.name, 40)) return say('Give them a name.');
    if (a < PARTNER_AGE || (said && said < PARTNER_AGE)) return say('They have to be ' + PARTNER_AGE + ' or older.');
    if (low(d.name) === low(state.pc.name) || findPerson(d.name) || castNamed(d.name)) return say('There’s already someone by that name.');
    const p = person({ name: d.name, age: a, pro: says(splitLook(d.body.own).look).has('who') ? readPro('', d.body.own) : d.body.picks.who, note: d.note, look: withAge(made.look, a), wear: made.wear, manner: d.manner, want: d.want, wont: d.wont, own: 1, mine: 1, trust: 1 });
    if (p.lock || [d.name, d.note, d.body.own, d.manner, d.want, d.wont].some((t) => underage(t))) return say('Everyone you write in is clearly an adult. Change what suggests otherwise.');
    p.arc.since = state.world.scenes; draftBusy = true; say('');
    let v = 'unknown', why = '';
    try { v = await vetPerson(p); } catch (e) { why = ERR[e && e.code] || ERR.upstream_error; }
    draftBusy = false;
    if (draft !== d) return;
    if (v !== 'clear') return say(why || (v === 'real' ? 'This reads as a real person. Everyone here is invented.' : v === 'unknown' ? 'The check gave no clear answer. Try again.' : 'Good Standing can’t add them. Everyone you write in is an invented adult, and not family.'));
    everywhere((s) => { if (!s.contacts.some((x) => x.id === p.id)) s.contacts.push(JSON.parse(JSON.stringify(p))); });
    if (d.soon) state.events.push('Bring ' + p.name + ' into the story in the next scene or two, for a reason of ' + pro(p).p + ' own. ' + cap(pro(p).s) + ' and the character are ' + (p.note ? 'not close yet' : 'strangers') + '.');
    draft = null; draftNote = ''; openCards.add(p.id); save(); renderPeople(true);
  }
  function renderPeople(now) {
    const view = $('view-people'), a = document.activeElement;
    /* never redraw a field while someone is typing in it */
    if (!now && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    if (!now && view.hidden) return;
    const here = peopleHere('');
    const list = state.contacts.slice().sort((x, y) => (here.indexOf(y) >= 0) - (here.indexOf(x) >= 0) || (y.trust + y.pull * 1.5) - (x.trust + x.pull * 1.5));
    fill($('ppList'), list, personCard, 'Nobody yet. People turn up as the story goes.');
    const left = CAST.filter((c) => !state.contacts.some((p) => p.cast === c.key)), ar = $('ppAround');
    ar.textContent = '';
    if (left.length) { const strip = el('div', 'strip'); left.forEach((c) => strip.append(aroundCard(c))); ar.append(el('h3', '', 'Still to meet'), strip); }
    writeForm();
  }
