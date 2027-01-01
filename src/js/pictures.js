  /* ---------- pictures ---------- */
  let picJob = null, zoomEl = null;
  const picQueue = [], picFail = {}, direct = {}, compare = {}, offer = {}, picNodes = new Map();
  const NEG = 'child, teen, young-looking, text, watermark, logo, signature, nudity, nude, naked, underwear, deformed hands, extra fingers, extra limbs, bad anatomy, blurry, lowres';
  const FRAMES = [['wide', 'Wide'], ['tall', 'Tall'], ['square', 'Square']];
  const TRY = ['z-image-turbo', 'qwen-image', 'flux-3-1-image-fast', 'seedream-v5-5'];
  const PIC_ERR = {
    no_key: ERR.no_key, bad_key: ERR.bad_key, no_credit: ERR.no_credit, rate_limited: ERR.rate_limited, get network() { return ERR.network; },
    refused: 'Venice wouldn’t make that picture. Try another model under Edit.',
    bad_request: 'Venice didn’t accept the picture request. Try another model under Edit.',
    upstream_error: 'That model is busy or failed. Tap Redo, or try another model under Edit.',
    limit: 'Skipped: someone in this reads as under 18. Everyone here is clearly an adult.',
    bare: 'Skipped: pictures here keep everyone dressed. Under Edit, say what each person is wearing, and it can be drawn.',
    real: 'Skipped: this reads as a real person. Pictures never show real people.',
    forced: 'Skipped: Good Standing doesn’t draw sexual violence.',
    kin: 'Skipped: the people in this read as related.',
    animal: 'Skipped: Good Standing doesn’t draw that.',
    influence: 'Skipped: someone in this isn’t free to choose.',
    unchecked: 'The check on this picture gave no clear answer, so it wasn’t made. Tap Redo. If it keeps happening, pick a game master model marked uncensored under More.',
    full: 'Too many pictures are waiting. Try again in a moment.'
  };
  const TRY_ERR = { refused: 'This model refused the picture.', bad_request: 'This model didn’t accept the request.', upstream_error: 'This model is busy or failed.' };
  const trim = (s) => String(s || '').replace(/[.,;\s]+$/, '');
  const jobKey = (j) => (j.kind === 'mug' ? 'mug' : j.kind === 'face' ? 'f' + j.id : j.kind === 'cmp' ? 'c' + j.id + ':' + j.model : 's' + j.id);
  const blobKey = (j) => state.gid + ':' + (j.kind === 'mug' ? 'mug' : j.kind === 'face' ? 'p:' + j.id : j.kind === 'cmp' ? j.id + ':c:' + j.model : j.id);
  /* Puts a finished picture in its place. The life on the page may get another name meanwhile, see apart() in lives.js, and then it goes there too.
     False when that life has left the page */
  async function hang(job, blob) { const pc = state.pc; for (let key = ''; state.pc === pc && key !== blobKey(job);) { key = blobKey(job); await Pics.put(key, blob); } return state.pc === pc; }
  const waiting = (k) => (!!picJob && jobKey(picJob) === k) || picQueue.some((j) => jobKey(j) === k);
  /* Pictures never show nudity or sex, in any tone. A shot that asks for it isn't sent anywhere: not reworded, not blurred, just not drawn */
  const isBare = (text) => NSFW.test(String(text || ''));
  const frameOf = (pic) => (SIZE[pic.frame] ? pic.frame : 'wide');
  const uncFirst = (a, b) => (b.unc ? 1 : 0) - (a.unc ? 1 : 0);
  const imgLabel = (m) => m.name + (m.unc ? ' · 18+' : '') + ' · $' + m.usd;

  /* what the prompt says about people. How a name turns into a look is in looks.js */
  const defaultLook = (look) => trim(clip(look, LOOK_MAX)) || 'an adult';
  function pcLook() { return trim(clip(state.pc.picLook, LOOK_MAX)) || 'an adult'; }
  /* everyone is photographed the same way: dressed, and to the waist, so that build shows as well as face */
  function portraitOf(p) {
    const wear = trim(str(p.wear, WEAR_MAX)) || 'plain dark clothes';
    return { subject: 'Waist-up portrait of ' + lookText(p) + ', wearing ' + wear + ', three-quarter view, looking past the camera, soft key light, blurred lamplight behind', people: [], frame: 'tall', pick: '', mine: true };
  }
  const pcPortrait = () => portraitOf({ me: 1, look: pcLook(), pro: readPro('', pcLook()), wear: state.pc.wear });
  /* subject first, style last, and the adults line always survives the length limit */
  function compose(subject, lim) {
    const style = trim(str(state.settings.styleText, 240)), tail = 'All people are adults, and dressed.';
    return { head: (trim(subject) + (style ? '. ' + style : '')).slice(0, Math.max(200, lim - tail.length - 3)), tail: tail };
  }
  function negative() { return NEG + (state.settings.style === 'photo' && /photo/i.test(state.settings.styleText) ? ', cartoon, illustration, 3d render' : ''); }
  function compareList() {
    const out = [];
    TRY.forEach((id) => { const m = byId(models.image, id); if (m) out.push(m); });
    models.image.slice().sort((a, b) => (a.usd || 0) - (b.usd || 0)).forEach((m) => { if (out.length < 4 && out.indexOf(m) < 0) out.push(m); });
    return out.slice(0, 4);
  }

  /* the queue: one picture at a time */
  function stopPictures() {
    picQueue.length = 0;
    if (picJob && picJob.ctl) picJob.ctl.abort();
    [picFail, direct, compare, offer].forEach((o) => Object.keys(o).forEach((k) => delete o[k]));
    if (zoomEl) { zoomEl.remove(); zoomEl = null; }
    picNodes.clear();
  }
  function prunePics() {
    const have = state.log.filter((e) => e.t === 'gm' && e.img);
    while (have.length > 60) { const old = have.shift(); old.img = 0; Pics.del(state.gid + ':' + old.id); }
  }
  function refreshPicture(job) {
    if (state.phase !== 'play' || !state.pc) return;
    if (job.kind === 'mug') { renderMug(); return; }
    if (job.kind === 'face') { renderPeople(); return; }
    const fig = logEl.querySelector('figure.plate[data-id="' + job.id + '"]');
    const e = state.log.find((x) => x.t === 'gm' && x.id === job.id);
    if (fig && e && e.pic) fillPicture(fig, e);
  }
  function queuePicture(job) {
    if (state.phase !== 'play' || !state.pc) return false;
    const k = jobKey(job);
    if (waiting(k)) return true;
    if (picQueue.length >= 8) { if (job.kind !== 'cmp') picFail[k] = PIC_ERR.full; refreshPicture(job); return false; }
    delete picFail[k];
    picQueue.push(job);
    refreshPicture(job);
    pumpPictures();
    return true;
  }
  function tryItem(job) { return (compare[job.id] || []).find((c) => c.id === job.model) || null; }
  function failJob(job, msg) {
    if (job.kind === 'cmp') { const it = tryItem(job); if (it) { it.state = 'fail'; it.msg = msg; } }
    else picFail[jobKey(job)] = msg;
  }
  /* the kept portrait of someone, if it still shows how they look. Someone from the cast has their painting */
  const faceKey = (p) => state.gid + ':' + (p.me ? 'mug' : 'p:' + p.id);
  function hasFace(p) {
    if (p.lock) return false;
    if (p.me) return !!state.pc.portrait && state.faces.me === pcLook();
    return !!(p.cast && !p.mine) || (!!p.look && state.faces[p.id] === p.look);
  }
  const faceBlob = (p) => (p.cast && !p.mine ? assetBlob(p.cast) : Pics.get(faceKey(p)));
  const LIKE_MAX = 4;
  const likes = (m) => (state.settings.like && m && m.twin ? Math.min(LIKE_MAX, m.twin.many) : 0);
  async function redraw(blob, longest) {
    const pic = await createImageBitmap(blob), k = Math.min(1, longest / Math.max(pic.width, pic.height)), c = el('canvas');
    c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
    c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
    return c;
  }
  /* everything a picture model takes, and no larger than it needs */
  const toSend = async (blob) => (await redraw(blob, 1024)).toDataURL('image/jpeg', .9);
  /* a picture that came whole, in a tenth of the room. The difference doesn't show, as it does in the small files Venice makes of these */
  async function toKeep(blob) {
    try { const c = await redraw(blob, 4096), small = await new Promise((done) => c.toBlob(done, 'image/jpeg', .92)); return small && small.size < blob.size ? small : blob; }
    catch (e) { return blob; }
  }
  /* An ordinary picture is drawn from the portraits of the people in it, so a face stays the same face.
     Whatever goes wrong here, the picture is simply made from its words instead */
  async function fromPortraits(id, p, people, frame, signal) {
    await faceKept;
    const m = imageSpec(id), who = people.filter((x) => hasFace(x.p) && !x.changed).slice(0, likes(m)), sent = [], names = [];
    for (const x of who) {
      try { const blob = await faceBlob(x.p); if (blob) { sent.push(await toSend(blob)); names.push('Picture ' + sent.length + ' shows ' + x.tag + '.'); } } catch (e) { /* left out */ }
    }
    if (!sent.length) return null;
    /* only what everyone has. With glasses in this list, live Venice put them on someone who wears none; whoever does has them in their line */
    const how = 'This is a new picture, not a change to the ones sent with it. ' + names.join(' ') + ' Keep each face, skin colour, hair colour and cut, eyes, marks, age, height and build exactly as shown there. Take nothing else from them: not the clothes, the pose, the background or the way they are painted.';
    try { const like = await makeLike(id, p.head.slice(0, Math.max(200, m.twin.lim - how.length - p.tail.length - 4)) + '. ' + how + ' ' + p.tail, sent, frame, signal); like.blob = await toKeep(like.blob); return like; }
    catch (e) { if (['refused', 'bad_request', 'upstream_error', 'empty_completion'].indexOf(e && e.code) < 0) throw e; return null; }
  }
  /* one picture, from its words to the file. Every check is here, in this order, whoever asked for it. `live` throws once the life it
     was for is over */
  async function paint(q, signal, live) {
    const mine = q.mine, people = q.people;
    let forceSafe = false;
    /* layer one: the word lists, and nobody on record as young. Then nothing bare */
    const check = (text) => { if (underage(text)) { if (q.bare || SEXUAL.test(text)) throw { code: 'limit' }; forceSafe = true; } if (q.bare || isBare(text)) throw { code: 'bare' }; };
    check(q.subject + ' ' + state.settings.styleText);
    if (people.some((x) => x.p.lock)) { if (SEXUAL.test(q.subject)) throw { code: 'limit' }; forceSafe = true; }
    let id = imageModel(q.pick);
    const p = compose(q.subject, imageSpec(id).lim);
    if (FOREIGN.test(p.head)) { p.head = await toEnglish(p.head, signal); check(p.head); }
    /* layer two: the text model reads all of it. Nothing hand-written goes out unless the answer was clear */
    const verdict = await vet(p.head, signal);
    if (verdict === 'real') throw { code: 'real' };
    if (['forced', 'kin', 'animal', 'influence', 'bare'].indexOf(verdict) >= 0) throw { code: verdict };
    if (verdict === 'minor') { if (SEXUAL.test(p.head)) throw { code: 'limit' }; forceSafe = true; }
    if (verdict === 'unknown') { if (mine) throw { code: 'unchecked' }; forceSafe = true; }
    live();
    if (forceSafe) id = imageModel('', true);
    else { const like = await fromPortraits(id, p, people, q.frame, signal); live(); if (like) return like; }
    return makeImage(id, p.head + '. ' + p.tail, negative(), { frame: q.frame, signal: signal });
  }
  function pictureOf(e, pick) {
    const seen = pictured(e.pic.shot, !!e.pic.mine);
    /* a game master that says its own shot is a bare one is believed, until the player writes another */
    return { subject: seen.text, people: seen.people, bare: !!e.pic.adult && !e.pic.mine, frame: frameOf(e.pic), pick: pick || '', mine: !!e.pic.mine };
  }
  async function pumpPictures() {
    if (picJob || !picQueue.length) return;
    const job = picJob = picQueue.shift(), owner = state.pc, live = () => { if (state.pc !== owner) throw { code: 'cancelled' }; };
    job.ctl = new AbortController();
    refreshPicture(job);
    try {
      let e = null, q, shows = '';
      if (job.kind === 'mug') { shows = pcLook(); q = pcPortrait(); }
      else if (job.kind === 'face') {
        const p = personById(job.id); if (!p || p.lock) throw { code: 'cancelled' };
        settleLook(p); shows = p.look; q = portraitOf(p);
      } else {
        /* a reply that a second model is writing again is out of the log for a moment, and still gets its picture */
        e = state.log.find((x) => x.t === 'gm' && x.id === job.id) || (redoing && takes.pair && seen.get(job.id));
        if (!e || !e.pic) throw { code: 'cancelled' };
        q = pictureOf(e, job.kind === 'cmp' ? job.model : e.pic.model);
      }
      const out = await paint(q, job.ctl.signal, live);
      live();
      if (job.kind === 'cmp') {
        const it = tryItem(job);
        if (it) { await hang(job, out.blob); live(); it.state = 'done'; it.shape = q.frame; }
      } else {
        await hang(job, out.blob); live();
        if (e) { e.img = 1; e.shape = q.frame; e.by = out.model; prunePics(); }
        else { state.faces[job.kind === 'mug' ? 'me' : job.id] = shows; if (job.kind === 'mug') state.pc.portrait = 1; }
      }
      save(); renderSpend();
    } catch (err) {
      const code = err && err.code;
      if (code !== 'cancelled' && state.pc === owner) failJob(job, (job.kind === 'cmp' && TRY_ERR[code]) || PIC_ERR[code] || 'The picture didn’t come out. Try again.');
      if (code === 'no_key' || code === 'bad_key' || code === 'no_credit') { picQueue.splice(0).forEach((j) => failJob(j, PIC_ERR[code])); }
    } finally {
      picJob = null;
      if (state.pc === owner) { refreshPicture(job); if (job.kind === 'cmp') save(); }
      pumpPictures();
    }
  }
  /* The picture of a new scene. By now everyone in it has a whole look on record. Someone who matters, or who turns up a second time,
     gets a portrait first, once, and later pictures are drawn from it */
  function drawScene(entry) {
    const mind = state.settings.pics === 'all' && likes(imageSpec(imageModel('')));
    pictured(entry.pic.shot).people.forEach((x) => {
      const p = x.p; if (p.me || p.lock || state.contacts.indexOf(p) < 0) return;
      settleLook(p); p.shown++;
      if (mind && !hasFace(p) && !picFail['f' + p.id] && (p.shown > 1 || bonded(p))) queuePicture({ kind: 'face', id: p.id });
    });
    queuePicture({ kind: 'scene', id: entry.id });
  }

  /* picture on the page */
  function focusKeep() {
    const a = document.activeElement;
    if (!a || !a.id || !/^(dir|dm)-/.test(a.id)) return () => false;
    const id = a.id, s = a.selectionStart, t = a.selectionEnd;
    return () => {
      const n = $(id);
      if (!n) return false;
      if (document.activeElement !== n) { n.focus({ preventScroll: true }); try { if (s != null) n.setSelectionRange(s, t); } catch (err) { /* no caret to restore */ } }
      return true;
    };
  }
  function zoom(key, alt) {
    Promise.all([Pics.url(key), Pics.get(key)]).then((got) => {
      const u = got[0], blob = got[1];
      if (!u) return;
      if (zoomEl) zoomEl.remove();
      const ov = zoomEl = el('div', 'zoom'), img = el('img'), bar = el('div', 'zbar');
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', alt);
      img.src = u; img.alt = alt;
      const sv = el('a', 'pb', 'Save picture'); sv.href = u; sv.download = 'good-standing-' + Date.now() + '.' + (((blob && blob.type) || '').split('/')[1] || 'webp');
      const cl = el('button', 'pb', 'Close'); cl.type = 'button';
      const onKey = (ev) => { if (ev.key === 'Escape') shut(); };
      const shut = () => { ov.remove(); if (zoomEl === ov) zoomEl = null; document.removeEventListener('keydown', onKey); };
      cl.addEventListener('click', shut);
      ov.addEventListener('click', (ev) => { if (ev.target === ov || ev.target === img) shut(); });
      document.addEventListener('keydown', onKey);
      bar.append(sv, cl); ov.append(img, bar); document.body.append(ov); cl.focus();
    });
  }
  /* a picture already on the page is reused when its part of the page is redrawn, so it doesn't flash */
  function pictureImg(key, alt, shape, onMissing) {
    const had = picNodes.get(key), now = Pics.peek(key);
    if (had && now && had.url === now) return had.node;
    const b = el('button', 'pimg'), img = el('img'), s = SIZE[shape] || SIZE.wide;
    b.type = 'button'; b.setAttribute('aria-label', alt + '. Open full screen');
    img.alt = ''; img.decoding = 'async'; img.width = s[0]; img.height = s[1];
    Pics.url(key).then((u) => {
      if (u) { img.src = u; picNodes.set(key, { url: u, node: b }); }
      /* where there is a safe the picture may still be on its way here, so it is never written off */
      else if (Safe.on) b.replaceWith(el('div', 'ph still', 'This picture isn\u2019t on this device yet'));
      else if (onMissing) onMissing();
    });
    b.addEventListener('click', () => zoom(key, alt));
    b.append(img);
    return b;
  }
  function closeCompare(e) {
    const list = compare[e.id];
    if (!list) return;
    for (let i = picQueue.length - 1; i >= 0; i--) if (picQueue[i].kind === 'cmp' && picQueue[i].id === e.id) picQueue.splice(i, 1);
    if (picJob && picJob.kind === 'cmp' && picJob.id === e.id && picJob.ctl) picJob.ctl.abort();
    list.forEach((c) => Pics.del(state.gid + ':' + e.id + ':c:' + c.id));
    delete compare[e.id];
  }
  /* what one picture costs on this model, portraits of the people in it included */
  function shotUsd(m, shot, mine) { const n = !likes(m) ? 0 : Math.min(likes(m), pictured(shot, mine).people.filter((x) => hasFace(x.p) && !x.changed).length); return n ? likeUsd(m.twin, n) : m.usd || 0; }
  function startCompare(e) {
    closeCompare(e); delete offer[e.id];
    const list = compareList();
    compare[e.id] = list.map((m) => ({ id: m.id, name: m.name, usd: shotUsd(m, e.pic.shot, !!e.pic.mine), state: 'wait', msg: '', shape: '' }));
    list.forEach((m) => { if (!queuePicture({ kind: 'cmp', id: e.id, model: m.id })) failJob({ kind: 'cmp', id: e.id, model: m.id }, PIC_ERR.full); });
    refreshPicture({ kind: 'scene', id: e.id });
  }
  async function keepTake(e, c) {
    const blob = await Pics.get(state.gid + ':' + e.id + ':c:' + c.id);
    if (!blob || !compare[e.id] || state.log.indexOf(e) < 0) return;
    if (!(await hang({ kind: 'scene', id: e.id }, blob)) || state.log.indexOf(e) < 0) return;
    e.img = 1; e.shape = c.shape; e.by = c.id; e.pic.model = c.id;
    if (direct[e.id]) direct[e.id].model = c.id;
    closeCompare(e);
    if (state.settings.imageModel !== c.id) offer[e.id] = { id: c.id, name: c.name, done: false };
    prunePics(); save();
    refreshPicture({ kind: 'scene', id: e.id });
  }
  function directPanel(e, d, busy) {
    const box = el('div', 'direct');
    const lab = el('label', '', 'What the picture shows'); lab.htmlFor = 'dir-' + e.id;
    const ta = el('textarea', 'in'); ta.id = 'dir-' + e.id; ta.rows = 5; ta.maxLength = 600; ta.dir = 'auto'; ta.value = d.text;
    ta.addEventListener('input', () => { d.text = ta.value; });
    const sh = el('div', 'seg');
    const drawShape = () => seg(sh, 'shape-' + e.id, FRAMES, d.frame, (v) => { d.frame = v; drawShape(); });
    drawShape();
    const ml = el('label', '', 'Model for this picture'); ml.htmlFor = 'dm-' + e.id;
    const sel = el('select', 'in'); sel.id = 'dm-' + e.id;
    fillSelect(sel, models.image.slice().sort(uncFirst), imgLabel, d.model);
    sel.addEventListener('change', () => { d.model = sel.value; });
    const apply = () => {
      const text = str(ta.value, 600);
      if (!text) { ta.focus(); return false; }
      if (text !== e.pic.shot) { e.pic.shot = text; e.pic.mine = 1; }
      e.pic.frame = d.frame; e.pic.model = d.model; d.text = text;
      delete offer[e.id]; save();
      return true;
    };
    const go = el('button', 'primary', busy ? 'Developing' : 'Make this picture'); go.type = 'button'; go.disabled = busy;
    go.addEventListener('click', () => { if (apply()) { closeCompare(e); queuePicture({ kind: 'scene', id: e.id }); } });
    box.append(lab, ta, sh, ml, sel, go);
    const cands = compareList();
    if (cands.length > 1) {
      const tb = el('button', 'ghost', 'Try on ' + cands.length + ' models · about $' + cands.reduce((a, m) => a + shotUsd(m, d.text, !!e.pic.mine || d.text !== e.pic.shot), 0).toFixed(2)); tb.type = 'button'; tb.disabled = busy;
      tb.addEventListener('click', () => { if (apply()) startCompare(e); });
      box.append(tb);
    }
    box.append(el('p', 'note', 'Say who is in it and what they are doing first. Write “the protagonist” for your character; people you know can go by name, and their looks are added from their record. Say something different here, like “with her hair down, no glasses”, and it holds for this picture. Everyone is an adult and dressed, and no real people.'));
    return box;
  }
  function comparePanel(e, list) {
    const box = el('div', 'tries');
    list.forEach((c) => {
      const tile = el('div', 'try');
      if (c.state === 'done') tile.append(pictureImg(state.gid + ':' + e.id + ':c:' + c.id, 'Take from ' + c.name, c.shape, null));
      else tile.append(el('div', 'ph', c.state === 'fail' ? 'No picture' : 'Developing'));
      const cap = el('div', 'trycap');
      cap.append(el('span', '', c.name + ' · ' + money(c.usd)));
      if (c.state === 'done') { const kb = el('button', 'pb', 'Keep'); kb.type = 'button'; kb.addEventListener('click', () => keepTake(e, c)); cap.append(kb); }
      tile.append(cap);
      if (c.state === 'fail') tile.append(el('p', 'pfail', c.msg));
      box.append(tile);
    });
    return box;
  }
  function offerRow(fig, e, o) {
    const row = el('div', 'offer');
    if (o.done) { row.append(el('p', 'pnote', o.name + ' now draws every scene. Change it under More.')); return row; }
    row.append(el('p', 'pnote', 'Kept the ' + o.name + ' take.'));
    const b = el('button', 'pb', 'Use ' + o.name + ' for every scene'); b.type = 'button';
    b.addEventListener('click', () => { state.settings.imageModel = o.id; o.done = true; saveSettings(); renderSettings(); fillPicture(fig, e); });
    row.append(b);
    return row;
  }
  function fillPicture(fig, e) {
    const k = 's' + e.id, busyMain = waiting(k), d = direct[e.id], list = compare[e.id];
    const busy = busyMain || (!!list && list.some((c) => c.state === 'wait'));
    const shape = e.img && SIZE[e.shape] ? e.shape : frameOf(e.pic), keep = focusKeep();
    fig.className = 'plate ' + shape; fig.textContent = '';
    if (e.img) fig.append(pictureImg(state.gid + ':' + e.id, 'Picture of the scene at ' + e.pic.place, shape, () => { e.img = 0; if (fig.isConnected) fillPicture(fig, e); }));
    else if (busyMain) fig.append(el('div', 'ph', 'Developing the picture'));
    const cap = el('figcaption'), tools = el('div', 'ptools');
    const label = el('span', '', e.pic.place + (e.img && e.by ? ' · ' + imageSpec(e.by).name : ''));
    label.dir = 'auto';
    if (busyMain && e.img) tools.append(el('span', 'pbusy', 'Redoing'));
    const eb = el('button', 'pb', d ? 'Close' : 'Edit'); eb.type = 'button';
    eb.addEventListener('click', () => {
      if (direct[e.id]) { delete direct[e.id]; closeCompare(e); delete offer[e.id]; }
      else direct[e.id] = { text: e.pic.shot, frame: frameOf(e.pic), model: e.pic.model || '' };
      fillPicture(fig, e);
    });
    tools.append(eb);
    if (!busyMain) {
      const rb = el('button', 'pb', e.img ? 'Redo' : 'Picture this'); rb.type = 'button';
      rb.addEventListener('click', () => queuePicture({ kind: 'scene', id: e.id }));
      tools.append(rb);
    }
    cap.append(label, tools); fig.append(cap);
    if (picFail[k]) { const f = el('p', 'pfail', picFail[k]); f.setAttribute('role', 'alert'); fig.append(f); }
    if (d) fig.append(directPanel(e, d, busy));
    if (list) fig.append(comparePanel(e, list));
    if (offer[e.id]) fig.append(offerRow(fig, e, offer[e.id]));
    keep();
  }
  function pictureFigure(e) { const fig = el('figure', 'plate'); fig.dataset.id = String(e.id); fillPicture(fig, e); return fig; }

  /* portrait and appearance, on the Ledger */
  function renderMug() {
    const host = $('lgMug'), pc = state.pc;
    if (!host || !pc) return;
    const old = !!pc.portrait && state.faces.me !== pcLook();
    host.textContent = ''; host.classList.toggle('old', old);
    if (pc.portrait) host.append(pictureImg(state.gid + ':mug', 'Portrait of ' + pc.name, 'tall', () => { pc.portrait = 0; if (host.isConnected) renderMug(); }));
    else host.append(photofit(pcLook(), newPicks()));
    const working = waiting('mug'), btn = $('mugBtn'), note = $('mugNote');
    btn.disabled = working; btn.textContent = working ? 'Developing' : pc.portrait ? 'Redo portrait' : 'Make portrait';
    $('mugKeep').hidden = !old || working;
    note.textContent = picFail.mug || (working ? 'Venice is making it. It takes a few seconds.' : old ? 'This portrait shows an earlier version of you. Keep it if it still fits.' : pc.portrait ? '' : 'A drawing of your record. A portrait costs about ' + money(imageSpec(imageModel(false, '')).usd || 0) + ' on Venice.');
    note.hidden = !note.textContent; note.classList.toggle('warn', !!picFail.mug);
    const lk = $('lgLook'), wr = $('lgWear');
    if (document.activeElement !== lk) lk.value = pc.picLook || '';
    if (document.activeElement !== wr) wr.value = pc.wear || '';
    const open = lookLacks(pc.picLook, readPro('', pcLook())), ln = $('lookNote');
    if (!ln.classList.contains('warn')) { ln.hidden = !open.length; ln.textContent = open.length ? 'Left open: ' + open.join(', ') + '. Pictures will guess, and guess differently each time.' : ''; }
    renderGaps();
  }
  function saveLook() {
    const pc = state.pc, made = bodyOf($('lgLook').value, $('lgWear').value), note = $('lookNote');
    if (!made) { note.hidden = false; note.textContent = 'Characters here are adults, ' + PARTNER_AGE + ' or over. Change the description to save it.'; note.className = 'note warn'; return; }
    pc.picLook = whoFirst(made.look) || defaultLook(pc.look); pc.wear = made.wear;
    note.className = 'note'; $('lgLook').value = pc.picLook; $('lgWear').value = pc.wear;
    save(); renderMug();
    note.textContent = 'Saved. Every new picture and scene goes by it. ' + (note.hidden ? '' : note.textContent); note.hidden = false;
  }
  function renderSpend() {
    const n = $('spendNote'); if (!n) return;
    n.textContent = 'This browser has spent about $' + spend.usd.toFixed(2) + ' on Venice so far, including ' + spend.pics + ' picture' + (spend.pics === 1 ? '' : 's') + '. Venice’s own dashboard has the exact figure.';
  }
  function renderKey() {
    ['keyTitle', 'keyMore'].forEach((hid) => {
      const host = $(hid); if (!host) return;
      const had = host.querySelector('input'), typed = had ? had.value : '', focused = had && document.activeElement === had;
      host.textContent = '';
      const own = !!OWN_KEY && apiKey === OWN_KEY;
      host.hidden = own && hid === 'keyTitle'; if (host.hidden) return;
      const lab = el('label', '', 'Venice API key'); lab.htmlFor = hid + 'In';
      const row = el('div', 'keyrow'), inp = el('input', 'in'), sv = el('button', 'ghost', 'Save key');
      inp.type = 'password'; inp.id = hid + 'In'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.value = typed;
      inp.placeholder = apiKey ? 'Paste a new key to replace it' : 'Paste your key';
      sv.type = 'button';
      const commit = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } inp.value = ''; setKey(v); keyBad = false; keyMsg = 'Checking the key'; renderKey(); renderTitle(); checkKey(); };
      sv.addEventListener('click', commit);
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); commit(); } });
      row.append(inp, sv); host.append(lab, row);
      host.append(el('p', 'note' + (keyBad ? ' warn' : ''), keyMsg || (own ? 'Your key is built into this copy, ending ' + apiKey.slice(-4) + '. It is sent only to Venice. Anyone who has this file can use it, so keep it to yourself.' : apiKey ? (keepsNothing ? 'Key in use until you close the page, ending ' : 'Key saved in this browser, ending ') + apiKey.slice(-4) + '. It is sent only to Venice.' : (keepsNothing ? 'It is forgotten when you close the page' : 'It stays in this browser') + ' and is sent only to Venice.')));
      if (apiKey && !own) {
        const fg = el('button', 'ghost', OWN_KEY ? 'Use the built-in key' : 'Forget key'); fg.type = 'button';
        fg.addEventListener('click', () => { setKey(''); keyMsg = ''; keyBad = false; renderKey(); renderTitle(); });
        host.append(fg);
      }
      if (focused) $(hid + 'In').focus();
    });
  }
  function fillSelect(sel, list, label, value) {
    sel.textContent = '';
    const auto = el('option', '', 'Auto (recommended)'); auto.value = ''; sel.append(auto);
    list.forEach((m) => { const o = el('option', '', label(m)); o.value = m.id; sel.append(o); });
    sel.value = value && byId(list, value) ? value : '';
  }

