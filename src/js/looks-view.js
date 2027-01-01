  /* ---------- how someone looks, on the page ----------
     The same choices on the creation screen and under Write someone in. The line they make is shown word for word, because every
     picture is drawn from it and the game master reads it. */
  const money = (n) => '$' + (n < .1 ? String(Math.round(n * 1000) / 1000) : n.toFixed(2));
  /* Someone's face, wherever the page shows it: their painting, else the portrait made from their look, else a drawing of the record.
     Nobody on record as young has one. `big` is the card, where a portrait opens full screen */
  function faceNode(p, alt, big) {
    if (p.cast && !p.mine) return artImg(p.cast, '', alt);
    if (p.lock || !p.look) return null;
    const drawn = () => photofit(settledLook(p.look, p.pro, p.name), newPicks()), key = faceKey(p);
    if (!state.faces[p.id]) return drawn();
    /* where there is a safe it may still be on its way here */
    const gone = () => { if (!Safe.on) delete state.faces[p.id]; if (n.isConnected) n.replaceWith(drawn()); };
    const n = big ? pictureImg(key, alt, 'tall', () => gone()) : el('img');
    if (!big) { n.alt = alt; n.decoding = 'async'; n.width = 832; n.height = 1216; const now = Pics.peek(key); if (now) n.src = now; else Pics.url(key).then((u) => { if (u) n.src = u; else gone(); }); }
    if (state.faces[p.id] !== p.look) n.classList.add('old');
    return n;
  }
  function tinyFace(p) { const n = p && faceNode(p, '', false); if (!n) return null; const s = paintDoor(el('span', 'tiny'), p); s.append(n); s.setAttribute('aria-hidden', 'true'); return s; }

  const newDraft = (picks) => ({ picks: picks || newPicks(), own: '' });
  /* the player's own words win over a choice about the same thing */
  function draftLook(d) { const own = splitLook(d.own); return { look: fromPicks(own.look, d.picks), wear: own.wear }; }
  /* 21 or over, by the words or by the number */
  function draftGrown(d) { const said = ageSaid(d.own); return said ? said >= PARTNER_AGE : says(splitLook(d.own).look).has('age') || d.picks.age >= PARTNER_AGE; }
  function lookPicker(host, id, d, changed) {
    const k = d.picks, over = []; host.textContent = '';
    /* a choice the player's own words have replaced steps back, so the form never shows two answers to one question */
    d.mark = () => { const own = says(splitLook(d.own).look); over.forEach((o) => o(own)); };
    const swatches = (key, label, list) => {
      const pickName = () => (list.find((o) => o[0] === k[key]) || list[0])[1];
      const box = el('div', 'pick'), lab = el('p', 'label', label + ' '), now = el('span', '', pickName()), line = el('div', 'swatches');
      over.push((own) => { box.classList.toggle('said', own.has(key)); now.textContent = own.has(key) ? 'In your own words' : pickName(); });
      lab.id = id + '-' + key + '-label'; lab.append(now); line.setAttribute('role', 'radiogroup'); line.setAttribute('aria-labelledby', lab.id);
      list.forEach((o, i) => {
        const l = el('label'), inp = el('input'); inp.type = 'radio'; inp.name = id + '-' + key; inp.value = o[0]; inp.id = id + '-' + key + '-' + i; inp.checked = o[0] === k[key]; inp.setAttribute('aria-label', o[1]);
        l.style.setProperty('--c', o[2]); l.append(inp); line.append(l);
        inp.addEventListener('change', () => { if (inp.checked) { k[key] = o[0]; changed(); } });
      });
      box.append(lab, line); return box;
    };
    const choice = (key, label, list) => {
      const f = el('div', 'field'), l = el('label', '', label), s = el('select', 'in'); l.htmlFor = s.id = id + '-' + key;
      list.forEach((o) => { const x = el('option', '', o[1]); x.value = o[0]; s.append(x); });
      if (!list.some((o) => o[0] === k[key])) k[key] = list[0][0];
      s.value = k[key]; s.addEventListener('change', () => { k[key] = s.value; changed(); });
      over.push((own) => f.classList.toggle('said', own.has(key === 'tall' ? 'height' : key)));
      f.append(l, s); return f;
    };
    const pair = (a, b) => { const r = el('div', 'pair'); r.append(a, b); return r; };
    const who = el('div', 'seg'), age = smallField('Age', id + '-age', k.age ? String(k.age) : '', 3, PARTNER_AGE + '+'), first = el('div', 'whorow'), last = el('div');
    age.lastChild.inputMode = 'numeric'; age.lastChild.addEventListener('input', () => { k.age = readAge(age.lastChild.value); changed(); });
    const drawWho = () => seg(who, id + '-who', [['she', 'Woman'], ['he', 'Man'], ['they', 'Person']], k.who, (v) => { k.who = v; drawWho(); drawLast(); changed(); });
    const drawLast = () => { last.textContent = ''; last.append(pair(k.who === 'he' ? choice('beard', 'Beard', BEARDS) : choice('bust', 'Bust', k.who === 'they' ? [FLAT].concat(BUSTS) : BUSTS), choice('glasses', 'Glasses', GLASSES))); };
    over.push((own) => { who.classList.toggle('said', own.has('who')); age.classList.toggle('said', own.has('age')); });
    first.append(who, age); drawWho(); drawLast();
    const hair = swatches('hair', 'Hair', HAIRS), cut = choice('cut', 'Cut', CUTS); cut.firstChild.className = 'sr'; hair.append(cut);
    host.append(first, swatches('skin', 'Skin', SKINS), hair, swatches('eyes', 'Eyes', EYES), pair(choice('tall', 'Height', TALLS), choice('build', 'Build', BUILDS)), last);
  }

  /* ---------- the photofit ----------
     A quick drawing of the line on the form, until there is a real portrait. It reads the line itself, so the player's own words count too */
  const lum = (hex) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) / 3;
  const wordIn = (t, words) => words.find((w) => new RegExp('\\b' + w + '\\b', 'i').test(t));
  function fitOf(look, k) {
    const parts = partsOf(look), of = (kind) => parts.filter((p) => TRAIT[kind].test(p)).join(', '), skin = of('skin'), hair = of('hair');
    const tone = SKINS.find((s) => skin.toLowerCase().indexOf(s[0]) >= 0) || SKINS[{ pale: 0, white: 1, fair: 1, olive: 2, tan: 3, tanned: 3, brown: 4, dark: 5, black: 6 }[low(wordIn(skin, ['very dark', 'dark', 'black', 'brown', 'tan', 'tanned', 'olive', 'fair', 'white', 'pale']))]] || SKINS.find((s) => s[0] === k.skin);
    const ink = HAIRS.find((h) => new RegExp('\\b' + h[0] + '\\b', 'i').test(hair)) || HAIRS[{ brown: 1, dark: 0, brunette: 1, ginger: 4, copper: 4, redhead: 4, blond: 5, golden: 5, grey: 6, gray: 6, platinum: 7 }[low(wordIn(hair, ['brown', 'brunette', 'dark', 'ginger', 'copper', 'redhead', 'blond', 'golden', 'grey', 'gray', 'platinum']))]] || HAIRS.find((h) => h[0] === k.hair);
    const cut = /shaved|bald/i.test(hair) ? 'shaved' : /braid|locs|dreadlocks/i.test(hair) ? 'braids' : /\bbob\b/i.test(hair) ? 'bob' : /ponytail|\bbun\b|tied/i.test(hair) ? 'tied' : /curl|afro/i.test(hair) ? 'curls' : /wav/i.test(hair) ? 'wavy' : /shoulder/i.test(hair) ? 'shoulder' : /long/i.test(hair) ? 'long' : /crop|buzz/i.test(hair) ? 'cropped' : /short|pixie|undercut/i.test(hair) ? 'short' : k.cut;
    const seen = of('eyes'), eyes = EYES.find((e) => new RegExp('\\b' + e[0] + '\\b', 'i').test(seen)) || EYES.find((e) => e[0] === k.eyes);
    const beard = of('beard'), body = parts.filter((p) => BUILT.test(p) && !TRAIT.hair.test(p)).join(' ');
    return { skin: tone[2], hair: ink[2], eyes: eyes[2], cut: cut, he: readPro('', look) === 'he', beard: /clean/i.test(beard) || !beard ? '' : /stubble/i.test(beard) ? 'stubble' : /full|long|big/i.test(beard) ? 'full' : 'short',
      glasses: !TRAIT.glasses.test(look) ? '' : /dark|thick|square|frames/i.test(of('glasses')) ? 'dark' : 'wire', wide: /heavy|fat|stout|plump/i.test(body) ? 84 : /sturdy|stocky|broad/i.test(body) ? 77 : /athletic|muscular|strong/i.test(body) ? 71 : /slender|slim|thin|skinny|slight/i.test(body) ? 57 : 64 };
  }
  const HAIR_BACK = {
    bob: 'M60 118C56 74 78 58 101 58s45 16 41 60c-1 18 2 32 3 45H57c1-13 4-27 3-45Z',
    shoulder: 'M61 118C57 74 78 57 101 57s44 17 40 61c-1 26 5 50 12 72H49c7-22 13-46 12-72Z',
    long: 'M61 118C57 73 78 57 101 57s44 16 40 61c-1 40 9 80 14 122H47c5-42 15-82 14-122Z',
    wavy: 'M59 116C53 74 78 55 101 55s48 19 42 61c-2 16 8 24 7 40s-10 22-3 38 14 26 8 46H47c-6-20 1-30 8-46s-4-22-3-38 9-24 7-40Z',
    tied: 'M118 72c22-6 38 6 40 26 2 22-10 34-6 62-14-6-24-22-22-44 1-16-4-32-12-44Z',
    braids: 'M62 118C58 74 78 58 101 58s43 16 39 60c0 14-8 22-14 24H76c-6-2-14-10-14-24Z'
  };
  const HAIR_TOP = {
    cropped: 'M68 114C63 76 82 64 101 64s38 12 33 50c-3-10-5-15-8-19-16-7-34-7-50 0-3 4-5 9-8 19Z',
    short: 'M66 118C56 74 80 56 104 57c26 0 42 20 32 61-3-12-5-18-9-23-20 1-34-3-42-13-6 9-14 16-19 36Z',
    bob: 'M66 130C56 74 80 58 101 58s45 16 35 72c-3-14-4-22-6-29-20 0-40 0-58-1-2 8-3 16-6 30Z',
    shoulder: 'M65 126C57 74 80 57 102 57s44 18 35 69c-3-16-9-28-20-38-10 12-26 16-41 18-5 5-9 11-11 20Z',
    long: 'M65 130C56 73 80 57 101 57s45 16 36 73c-4-20-16-34-36-46-20 12-32 26-36 46Z',
    wavy: 'M64 124C54 72 80 55 102 55s47 18 36 69c-4-14-8-24-18-32-14 8-30 10-42 8-6 6-11 13-14 24Z',
    tied: 'M67 114C61 75 81 63 101 63s40 12 34 51c-4-13-9-21-16-26-12-5-24-5-36 0-7 5-12 13-16 26Z',
    braids: 'M66 116C60 75 81 62 101 62s41 13 35 54c-5-14-18-24-35-34-17 10-30 20-35 34Z'
  };
  function photofit(look, k) {
    const f = fitOf(look, k), svg = sv('svg', { viewBox: '0 0 200 300', 'class': 'fit', role: 'img', 'aria-label': 'Photofit: ' + look }), id = 'pf' + (photofit.n = (photofit.n | 0) + 1);
    const put = (d, fill, more) => { const n = sv('path', Object.assign({ d: d, fill: fill }, more)); svg.append(n); return n; };
    const defs = sv('defs', {}), grad = (name, box, stops) => { const g = sv('linearGradient', Object.assign({ id: id + name }, box)); stops.forEach((s) => g.append(sv('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] }))); defs.append(g); return 'url(#' + id + name + ')'; };
    svg.append(defs);
    svg.append(sv('rect', { width: 200, height: 300, fill: grad('a', { x1: 0, y1: 0, x2: .4, y2: 1 }, [[0, '#cfeaff', 1], [1, '#8fcbff', 1]]) }));
    [[30, 60, 13, '#ffffff', .8], [164, 42, 17, '#ffffff', .7], [178, 128, 10, '#ffc629', .9], [20, 150, 16, '#ffb6ca', .9]].forEach((c) => svg.append(sv('circle', { cx: c[0], cy: c[1], r: c[2], fill: c[3], opacity: c[4] })));
    const shade = grad('s', { x1: 0, y1: 0, x2: 1, y2: 0 }, [[.5, '#2b1650', 0], [.72, '#2b1650', .12], [1, '#2b1650', .2]]), w = f.wide + (f.he ? 7 : 0);
    const curls = (list) => list.forEach((c) => svg.append(sv('circle', { cx: c[0], cy: c[1], r: c[2], fill: f.hair })));
    if (HAIR_BACK[f.cut]) put(HAIR_BACK[f.cut], f.hair);
    if (f.cut === 'curls') curls([[101, 92, 40], [62, 104, 15], [140, 104, 15], [57, 124, 14], [145, 124, 14], [62, 143, 12], [140, 143, 12]]);
    const neck = f.he ? 19 : 14.5, coat = 'M' + (101 - w - 14) + ' 300C' + (101 - w - 12) + ' 246 ' + (101 - w) + ' 226 ' + (101 - w + 24) + ' 214L' + (101 - neck - 6) + ' 197 101 236 ' + (101 + neck + 6) + ' 197 ' + (101 + w - 24) + ' 214C' + (101 + w) + ' 226 ' + (101 + w + 12) + ' 246 ' + (101 + w + 14) + ' 300Z';
    put('M' + (101 - neck) + ' 140h' + neck * 2 + 'v52l9 12-' + (neck + 9) + ' 36-' + (neck + 9) + '-36 9-12Z', f.skin);
    put('M' + (101 - neck) + ' 156c10 13 28 13 ' + neck * 2 + ' 0v12c-12 14-26 14-' + neck * 2 + ' 0Z', '#2b1650', { opacity: .34 });
    put(coat, '#6a4fd0');
    put('M' + (101 - neck - 6) + ' 197 101 236l-9 26-' + (neck + 16) + '-46Z', '#8a72e6'); put('M' + (101 + neck + 6) + ' 197 101 236l9 26 ' + (neck + 16) + '-46Z', '#5038ab');
    const face = f.he ? 'M69 112c0-28 14-42 32-42s32 14 32 42c0 14-1 24-5 33-5 12-15 20-27 20s-22-8-27-20c-4-9-5-19-5-33Z' : 'M70 112c0-28 13-42 31-42s31 14 31 42c0 14-3 24-8 33-6 11-14 19-23 19s-17-8-23-19c-5-9-8-19-8-33Z';
    if (f.cut !== 'bob' && f.cut !== 'shoulder' && f.cut !== 'long' && f.cut !== 'wavy') { svg.append(sv('ellipse', { cx: 69, cy: 120, rx: 5, ry: 9, fill: f.skin })); svg.append(sv('ellipse', { cx: 133, cy: 120, rx: 5, ry: 9, fill: f.skin })); }
    put(face, f.skin);
    if (f.cut === 'shaved') put('M69 106c1-24 15-36 32-36s31 12 32 36c-8-12-18-17-32-17s-24 5-32 17Z', '#2b1650', { opacity: .2 });
    if (f.beard) put('M69 116c2 10 5 17 10 23 7 1 9-2 22-2s15 3 22 2c5-6 8-13 10-23 1 14-1 25-5 33-5 ' + (f.beard === 'full' ? '21-15 35-27 35s-22-14-27-35' : '12-15 20-27 20s-22-8-27-20') + 'c-4-8-6-19-5-33Zm22 27c6 5 14 5 20 0-7-2-13-2-20 0Z', f.beard === 'stubble' ? '#2b1650' : f.hair, { opacity: f.beard === 'stubble' ? .24 : 1, 'fill-rule': 'evenodd' });
    /* the rest of the face is only hinted at: this is a sketch of the record, not a likeness */
    const ink = lum(f.skin) < 70 ? { stroke: '#f0c9ae', opacity: .42 } : { stroke: '#2b1650', opacity: .46 };
    [86.5, 115.5].forEach((x) => { put('M' + (x - 7) + ' 119.5c4-5 10-5 14 0-4 4-10 4-14 0Z', '#ece7dd'); svg.append(sv('circle', { cx: x, cy: 119, r: 3.1, fill: f.eyes }), sv('circle', { cx: x, cy: 119, r: 1.3, fill: '#241243' })); });
    put('M78.5 119.5c4-6 12-6 16 0M107.5 119.5c4-6 12-6 16 0', 'none', { stroke: '#241243', 'stroke-width': 1.7, 'stroke-linecap': 'round', opacity: .8 });
    put('M79 109c5-4 11-4 15-1.5M108 107.5c4-2.5 10-2.5 15 1.5M102 124c2 6 4 9 3 12-2 2-5 2-7 1M93 147.5c5 3 11 3 16 0', 'none', Object.assign({ 'stroke-width': 2, 'stroke-linecap': 'round' }, ink));
    if (HAIR_TOP[f.cut]) put(HAIR_TOP[f.cut], f.hair);
    if (f.cut === 'curls') curls([[72, 97, 11], [84, 87, 12], [101, 83, 13], [118, 87, 12], [130, 97, 11], [101, 70, 20], [80, 74, 15], [122, 74, 15]]);
    if (f.cut === 'braids') [[60, 0], [142, 0]].forEach((c) => { for (let i = 0; i < 9; i++) svg.append(sv('ellipse', { cx: c[0] + (i % 2 ? 2.4 : -2.4), cy: 132 + i * 11, rx: 7.6 - i * .35, ry: 7.4, fill: f.hair })); });
    if (f.glasses) { const deep = lum(f.skin) < 95, g = { fill: deep ? 'rgba(210,235,238,.3)' : 'rgba(210,235,238,.22)', stroke: f.glasses === 'dark' ? '#241243' : deep ? '#e6d2a0' : '#54401f', 'stroke-width': f.glasses === 'dark' ? 4.4 : 2.3 }; [86.5, 115.5].forEach((x) => svg.append(f.glasses === 'dark' ? sv('rect', Object.assign({ x: x - 12, y: 110, width: 24, height: 18, rx: 4 }, g)) : sv('circle', Object.assign({ cx: x, cy: 119, r: 11 }, g)))); put('M98 117c2-2 4-2 6 0M74 117l-5-1M128 117l5-1', 'none', { stroke: g.stroke, 'stroke-width': g['stroke-width'] }); }
    /* one lamp, from the left */
    const lit = sv('g', { 'clip-path': 'url(#' + id + 'c)' }), clip = sv('clipPath', { id: id + 'c' });
    [coat, face, HAIR_BACK[f.cut], HAIR_TOP[f.cut], 'M' + (101 - neck) + ' 140h' + neck * 2 + 'v70h-' + neck * 2 + 'Z'].filter(Boolean).forEach((d) => clip.append(sv('path', { d: d }))); defs.append(clip);
    lit.append(sv('rect', { x: 0, y: 40, width: 200, height: 260, fill: shade })); svg.append(lit);
    return svg;
  }

  /* ---------- what the player's own line leaves open ----------
     The form leaves nothing open, but a life from an older build has its looks in free words, and pictures guess the rest anew each time.
     It is never picked for the player: a wrong pick would contradict the portrait they already have. So the story asks, once a visit, and
     the Ledger offers just the choices that are missing */
  const GAP_PICKS = { skin: [['skin', 'Skin', SKINS]], hair: [['hair', 'Hair', HAIRS], ['cut', 'Cut', CUTS]], eyes: [['eyes', 'Eyes', EYES]], height: [['tall', 'Height', TALLS]], build: [['build', 'Build', BUILDS]], bust: [['bust', 'Bust', BUSTS]] };
  const myGaps = () => lookLacks(pcLook(), readPro('', pcLook()));
  let gapAsked = false;
  function gapHint() {
    const box = el('div', 'aside gaps'), row = el('div', 'actions'), done = () => { gapAsked = true; renderTools(); };
    row.append(btn('ghost', 'Fill it in', () => { done(); setTab('ledger'); const s = $('lookOpen').querySelector('select'); if (s) { s.scrollIntoView({ block: 'center' }); s.focus({ preventScroll: true }); } }), btn('ghost quiet', 'Not now', done));
    box.append(el('p', 'note', 'Your record doesn\u2019t say your ' + listed(myGaps()) + ', so pictures of you guess, and guess differently each time.'), row);
    return box;
  }
  function renderGaps() {
    const host = $('lookOpen'), gaps = myGaps(), now = state.gid + ' ' + gaps.join(), grid = el('div', 'pair');
    /* only when something changed, so that half-made choices stay */
    if (host.dataset.now === now) return;
    host.dataset.now = now; host.textContent = ''; host.hidden = !gaps.length;
    gaps.flatMap((g) => GAP_PICKS[g]).forEach((f) => {
      const box = el('div', 'field'), l = el('label', '', f[1]), s = el('select', 'in'); l.htmlFor = s.id = 'gap-' + f[0];
      [['', 'Choose']].concat(f[2]).forEach((o) => { const x = el('option', '', o[1]); x.value = o[0]; s.append(x); });
      box.append(l, s); grid.append(box);
    });
    host.append(grid, btn('ghost', 'Add to your record', fillGaps));
  }
  function fillGaps() {
    const got = (k) => { const s = $('gap-' + k); return s ? s.value : ''; }, line = $('lgLook'), had = says(line.value), note = $('lookNote');
    const words = [got('skin'), got('cut') ? hairText(got('cut'), got('hair')) : got('hair') && got('hair') + ' hair', got('eyes') && got('eyes') + ' eyes', got('tall'), got('build') && buildWord(got('build')), got('bust')]
      .filter(Boolean).map((w) => w.replace(/\s+/g, ' ').trim()).filter((w) => !traitsOf(w).some((t) => had.has(t)));
    if (!words.length) { $('lookOpen').querySelector('select').focus(); return; }
    const next = whoFirst(fillLook(line.value, words.join(', ')));
    if (words.some((w) => next.indexOf(w) < 0)) { note.hidden = false; note.className = 'note warn'; note.textContent = 'There\u2019s no room left for that. Shorten your appearance first.'; return; }
    line.value = next; saveLook(); if (!myGaps().length) $('lookSave').focus();
  }

  /* ---------- the form on the creation screen ---------- */
  let born = newDraft();
  function bornLook() { const made = draftLook(born); return { look: defaultLook(made.look), wear: made.wear || CALLING_LOOK[radio('calling')] || '' }; }
  function renderForm() {
    const d = born, made = bornLook(), now = d.face && d.face.look === made.look, host = $('idMug');
    if (d.mark) d.mark();
    if (!$('lookWarn').hidden && !formFault()) $('lookWarn').hidden = true;
    $('idLine').textContent = cap(made.look) + '.';
    host.textContent = '';
    if (d.face) { const i = el('img'); i.src = d.face.url; i.alt = 'Your portrait'; host.append(i); host.classList.toggle('old', !now); } else host.append(photofit(made.look, d.picks));
    const b = $('idMake'), n = $('idNote'), usd = imageSpec(imageModel(false, '')).usd;
    b.disabled = !!d.busy || !apiKey; b.textContent = d.busy ? 'Developing' : d.face ? 'Redo portrait' : 'Make portrait';
    n.className = 'note' + (d.fail ? ' warn' : '');
    n.textContent = d.fail || (d.busy ? 'Venice is making it. It takes a few seconds.' : d.face && !now ? 'This portrait shows an earlier version of you.' : d.face ? 'Later pictures of you are drawn from it.' : 'About ' + money(usd || 0) + ' on Venice. Skip it and one is made as you begin.');
    if (state.settings.pics === 'off' && !d.face && !d.busy && !d.fail) n.textContent = 'About ' + money(usd || 0) + ' on Venice.';
  }
  function drawForm() { lookPicker($('pcPicks'), 'pk', born, renderForm); $('pcLook').value = born.own; renderForm(); }
  /* says what is wrong with the form, or nothing */
  function formFault() {
    const name = $('pcName').value, own = born.own;
    if (underage(own) || underage(name)) return 'Characters here are adults. Change the name or your own words to continue.';
    return draftGrown(born) ? '' : 'Characters here are adults, ' + PARTNER_AGE + ' or over. Change the age to continue.';
  }
  function checkForm() {
    const bad = formFault(); $('lookWarn').textContent = bad; $('lookWarn').hidden = !bad;
    if (bad) $(/age to/.test(bad) && !ageSaid(born.own) ? 'pk-age' : 'pcLook').focus();
    return !bad;
  }
  /* the first picture of a life is drawn from this one, so it waits until it is kept */
  let faceKept = Promise.resolve();
  function keepFace(d, blob, look) {
    faceKept = (async () => {
      if (state.pc !== d.pc || !(await hang({ kind: 'mug' }, blob))) return;
      state.pc.portrait = 1; state.faces.me = look; save(); renderMug();
    })().catch(() => {});
    return faceKept;
  }
  async function bornPortrait() {
    const d = born; if (d.busy || !checkForm()) return;
    const made = bornLook(); d.busy = new AbortController(); d.fail = ''; renderForm();
    try {
      const out = await paint(portraitOf({ me: 1, look: made.look, pro: d.picks.who, wear: made.wear }), d.busy.signal, () => { if (born !== d && (!d.pc || state.pc !== d.pc)) throw { code: 'cancelled' }; });
      if (d.face) URL.revokeObjectURL(d.face.url);
      d.face = { look: made.look, blob: out.blob, url: URL.createObjectURL(out.blob) };
      /* the player began while it was still developing */
      if (d.pc) keepFace(d, out.blob, made.look);
      renderSpend();
    } catch (e) { if (!e || e.code !== 'cancelled') d.fail = PIC_ERR[e && e.code] || 'The portrait didn’t come out. Try again.'; }
    d.busy = null; if (born === d) renderForm();
  }
