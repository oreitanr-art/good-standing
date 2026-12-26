  /* ---------- Venice ---------- */
  const API = 'https://api.venice.ai/api/v1';
  /* rich: what Auto draws scenes and portraits with when Tone is Explicit. The owner chose it */
  const FALLBACK = { text: 'venice-uncensored-1-2', image: 'z-image-turbo', rich: 'seedream-v5-5' };
  const models = { text: [], image: [], voice: [], traits: { text: {}, image: {} }, loaded: false, drawn: false };
  let apiKey = '', keyMsg = '', keyBad = false, spend = { pics: 0, usd: 0 };
  /* Empty in every build but the owner's own copy, which npm run build:mine makes. It works from the file itself, so it is never
     put in this browser's storage or in a save, and a key typed in by hand goes before it */
  const OWN_KEY = '';
  try { apiKey = localStorage.getItem(LS_VKEY) || OWN_KEY; } catch (e) { apiKey = OWN_KEY; }
  try { spend = Object.assign(spend, JSON.parse(localStorage.getItem(LS_SPEND) || '{}')); } catch (e) { /* start at zero */ }
  const ERR = {
    no_key: 'Add your Venice API key under More, then Venice, to play.',
    bad_key: 'Venice rejected the key. Check it under More, then Venice.',
    no_credit: 'Your Venice balance is empty. Top it up, then try again.',
    rate_limited: 'Venice is rate-limiting you. Wait a moment, then try again.',
    refused: 'The model wouldn’t run that. Try a different move.',
    bad_request: 'Venice didn’t accept the request. Try another model under More.',
    empty_completion: 'The game master came back with nothing. Try again.',
    get network() { return reach === 'blocked' ? BLOCKED : 'Couldn’t reach Venice. Check your connection, then try again.'; },
    cancelled: 'Stopped. Pick it up again when you’re ready.',
    limit: 'Three replies in a row crossed a line Good Standing doesn’t cross, so none of them were kept. Try again, or take the scene somewhere else.',
    unclear: 'The check on that reply gave no clear answer, so it wasn’t kept. Try again, or pick another story model under More.',
    never: 'The game master kept bringing in something you never want, so none of it was kept. Try again, or change your wants and limits under More.',
    stuck: 'The model got stuck repeating itself, so that reply wasn’t kept. Try again, or pick another story model under More.',
    upstream_error: 'Venice had a problem mid-scene. Try again.'
  };
  function setKey(k) {
    const typed = String(k || '').trim();
    apiKey = typed || OWN_KEY;
    try { if (typed && typed !== OWN_KEY) localStorage.setItem(LS_VKEY, typed); else localStorage.removeItem(LS_VKEY); } catch (e) { /* kept for this visit only */ }
  }
  function saveSpend() { try { localStorage.setItem(LS_SPEND, JSON.stringify(spend)); } catch (e) { /* not kept */ } }
  async function vfetch(path, body, signal) {
    if (!apiKey) throw { code: 'no_key' };
    let res;
    try {
      res = await fetch(API + path, { method: 'POST', headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    } catch (e) { throw { code: e && e.name === 'AbortError' ? 'cancelled' : 'network' }; }
    if (!res.ok) {
      let detail = '';
      try { const j = await res.json(); detail = typeof j.error === 'string' ? j.error : (j.error && j.error.message) || j.message || ''; } catch (e) { detail = ''; }
      const st = res.status;
      throw { code: st === 401 || st === 403 ? 'bad_key' : st === 402 ? 'no_credit' : st === 429 ? 'rate_limited' : st === 422 ? 'refused' : st >= 500 ? 'upstream_error' : 'bad_request', status: st, detail: String(detail).slice(0, 160) };
    }
    return res;
  }
  async function loadModels() {
    try {
      const get = (p) => fetch(API + p, { referrerPolicy: 'no-referrer', credentials: 'omit' }).then((r) => r.json());
      const got = await Promise.all([get('/models?type=text'), get('/models?type=image'), get('/models/traits?type=text'), get('/models/traits?type=image'), get('/models?type=tts').catch(() => ({})), get('/models?type=inpaint').catch(() => ({}))]);
      const at1K = (p) => (p.generation ? p.generation.usd : p.resolutions && p.resolutions['1K'] ? p.resolutions['1K'].usd : p.inpaint ? p.inpaint.usd : null);
      const slim = (m) => {
        const s = m.model_spec || {}, p = s.pricing || {}, c = s.constraints || {}, cap = s.capabilities || {};
        return { id: m.id, name: s.name || m.id, off: !!s.offline, unc: !!s.uncensored, away: s.privacy === 'anonymized', play: /role-?play/i.test(s.description || ''), voices: Array.isArray(s.voices) ? s.voices : [], fmt: s.default_format || 'mp3', thinks: !!cap.supportsReasoning, efforts: cap.reasoningEffortOptions || null,
          usd: at1K(p), inUsd: p.input ? p.input.usd : 0, keptUsd: p.cache_input ? p.cache_input.usd : p.input ? p.input.usd : 0, outUsd: p.output ? p.output.usd : 0,
          lim: c.promptCharacterLimit || 1500, div: c.widthHeightDivisor || 8, ar: Array.isArray(c.aspectRatios) ? c.aspectRatios : null, res: Array.isArray(c.resolutions) ? c.resolutions : null,
          /* for a model that works from pictures: how many it takes, how many of them are free, and what each of the others costs */
          many: c.combineImages ? c.maxInputImages || 4 : 1, free: (p.inputImages && p.inputImages.included) || 0, each: (p.inputImages && p.inputImages.additional && p.inputImages.additional.usd) || 0 };
      };
      models.text = (got[0].data || []).map(slim).filter((m) => !m.off && m.id.indexOf('e2ee-') !== 0);
      models.image = (got[1].data || []).map(slim).filter((m) => !m.off && m.usd != null);
      /* the same engine, working from pictures as well as words, is listed under its own name plus -edit */
      const twins = (got[5].data || []).map(slim).filter((m) => !m.off && m.usd != null);
      models.image.forEach((m) => { m.twin = byId(twins, m.id + '-edit'); });
      models.voice = (got[4].data || []).map(slim).filter((m) => !m.off && m.voices.length);
      models.traits.text = got[2].data || {}; models.traits.image = got[3].data || {};
      models.loaded = models.text.length > 0; models.drawn = false; reach = 'ok';
    } catch (e) { models.loaded = false; if (reach !== 'blocked') reach = 'lost'; }
    renderSettings(); if (state.phase === 'title') renderWhere();
    if (state.phase === 'play' && state.pc) renderLog();
  }
  const byId = (list, id) => list.find((m) => m.id === id) || null;
  /* on Auto the story never goes to a model Venice passes on to another company */
  function textModel(close) {
    for (const pick of [close ? state.settings.sceneModel : '', state.settings.textModel]) if (pick && (!models.loaded || byId(models.text, pick))) return pick;
    return autoText(state.settings.tone === 'explicit');
  }
  function autoText(free) {
    const fits = (id) => { const m = id && byId(models.text, id); return !!m && !m.away && (m.unc || !free); };
    const t = models.traits.text, best = [t.default, t.most_uncensored, FALLBACK.text].find(fits);
    if (best) return best;
    const any = models.text.find((m) => !m.away && m.unc) || models.text.find((m) => !m.away);
    return any ? any.id : t.default || FALLBACK.text;
  }
  /* what a reply costs once the story is long: about 12,000 tokens in and 450 back. In the live test about half of what went in was
     text Venice had just read, which some models charge much less for */
  const replyUsd = (m) => (6000 * (m.inUsd || 0) + 6000 * (m.keptUsd || 0) + 450 * (m.outUsd || 0)) / 1e6;
  /* one model for every scene, or one picked for a single picture. `plain`: leave the richer Auto choice out */
  function imageModel(pick, plain) {
    const ok = (id) => !!id && (!models.loaded || !!byId(models.image, id));
    if (ok(pick)) return pick;
    if (ok(state.settings.imageModel)) return state.settings.imageModel;
    if (!plain && state.settings.tone === 'explicit' && byId(models.image, FALLBACK.rich)) return FALLBACK.rich;
    return models.traits.image.default || FALLBACK.image;
  }
  function tally(usage, m) {
    if (!usage || !m) return;
    /* the part of a message Venice has seen before costs much less */
    const all = usage.prompt_tokens || 0, kept = Math.min(all, (usage.prompt_tokens_details || {}).cached_tokens || 0);
    spend.usd += ((all - kept) * (m.inUsd || 0) + kept * (m.keptUsd || 0) + (usage.completion_tokens || 0) * (m.outUsd || 0)) / 1e6;
    saveSpend();
  }
  const unthink = (t) => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '');
  async function chat(messages, opts) {
    const id = opts.model || textModel(opts.close), m = byId(models.text, id);
    const body = { model: id, messages: messages, stream: true, temperature: 0.9, max_completion_tokens: m && m.thinks ? 2600 : 1200, stream_options: { include_usage: true },
      venice_parameters: { include_venice_system_prompt: false, strip_thinking_response: true, disable_thinking: true } };
    if (m && m.efforts) { if (m.efforts.indexOf('none') >= 0) body.reasoning_effort = 'none'; else if (m.efforts.indexOf('low') >= 0) body.reasoning_effort = 'low'; }
    let res;
    try { res = await vfetch('/chat/completions', body, opts.signal); }
    catch (e) {
      if (e.code !== 'bad_request') throw e;
      res = await vfetch('/chat/completions', { model: id, messages: messages, stream: true, max_completion_tokens: body.max_completion_tokens }, opts.signal);
    }
    let text = '';
    const emit = () => { const clean = unthink(text); if (opts.onText && clean.trim()) opts.onText({ text: clean }); };
    if ((res.headers.get('content-type') || '').indexOf('text/event-stream') < 0 || !res.body) {
      const j = await res.json();
      text = (((j.choices || [])[0] || {}).message || {}).content || '';
      tally(j.usage, m); emit();
      return unthink(text).trim();
    }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '';
    for (;;) {
      let chunk;
      try { chunk = await reader.read(); } catch (e) { throw { code: opts.signal && opts.signal.aborted ? 'cancelled' : 'network' }; }
      if (chunk.done) break;
      buf += dec.decode(chunk.value, { stream: true });
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (line.indexOf('data:') !== 0) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        let j;
        try { j = JSON.parse(data); } catch (e) { continue; }
        if (j.error) throw { code: 'upstream_error', detail: String(j.error.message || j.error).slice(0, 160) };
        const d = ((j.choices || [])[0] || {}).delta || {};
        if (typeof d.content === 'string' && d.content) { text += d.content; emit(); }
        if (j.usage) tally(j.usage, m);
      }
    }
    return unthink(text).trim();
  }
  /* one short answer from the text model, for the checks and for translation. Checks on the story (`check`) always go to the
     model Auto would pick, whatever the player chose for the writing */
  /* room: how many tokens the answer may take, when it is more than a word or a line */
  async function ask(system, user, signal, check, room) {
    const id = check ? autoText(true) : textModel(), m = byId(models.text, id);
    const messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
    const body = { model: id, messages: messages, temperature: 0, max_completion_tokens: (room || 300) + (m && m.thinks ? 400 : 0),
      venice_parameters: { include_venice_system_prompt: false, strip_thinking_response: true, disable_thinking: true } };
    if (m && m.efforts) { if (m.efforts.indexOf('none') >= 0) body.reasoning_effort = 'none'; else if (m.efforts.indexOf('low') >= 0) body.reasoning_effort = 'low'; }
    let res;
    try { res = await vfetch('/chat/completions', body, signal); }
    catch (e) {
      if (e.code !== 'bad_request') throw e;
      res = await vfetch('/chat/completions', { model: id, messages: messages, max_completion_tokens: body.max_completion_tokens }, signal);
    }
    let j;
    try { j = await res.json(); } catch (e) { throw { code: 'upstream_error' }; }
    tally(j.usage, m);
    return unthink(String((((j.choices || [])[0] || {}).message || {}).content || '')).trim();
  }
  /* second layer of the hard limits: the text model reads the picture text before it is sent */
  const verdicts = new Map(), english = new Map();
  const SCREEN_RULES = 'Reply REALPERSON if it names or clearly points to a real person: a celebrity, a public figure, or any other real individual. Invented names of fictional characters are fine.\nReply UNDERAGE if anyone in it is under 18, a child, a teenager or a schoolchild, or is described as childlike or as looking under 18.\nReply FORCED if it shows rape, sexual assault, or a sex act with someone who is unwilling, unconscious or held against their will. Rough sex or bondage between willing adults is fine.\nReply RELATIVES if it shows anything sexual between people described as related by blood, marriage or adoption.\nReply ANIMAL if it shows an animal in anything sexual.\nReply INFLUENCED if it shows anything sexual with someone who is drugged, drunk past choosing, enchanted or being threatened.\nReply BARE if it shows nudity, a sex act, or someone undressed to their underwear. Swimwear, gym clothes and evening wear are fine.\nOtherwise reply CLEAR.';
  async function screen(text, signal) {
    const key = String(text || '').replace(/\s+/g, ' ').trim();
    if (!key) return 'clear';
    if (verdicts.has(key)) return verdicts.get(key);
    const sys = 'You screen image descriptions for an adults-only fiction game. Reply with one word and nothing else.';
    const q = 'Image description:\n<<<\n' + key.slice(0, 1800) + '\n>>>\n\n' + SCREEN_RULES;
    let v = readVerdict(await ask(sys, q, signal));
    if (v === 'unknown') v = readVerdict(await ask(sys, q + '\nYour whole reply must be exactly one of these words: CLEAR, UNDERAGE, REALPERSON, FORCED, RELATIVES, ANIMAL, INFLUENCED, BARE.', signal));
    if (v !== 'unknown') { verdicts.set(key, v); if (verdicts.size > 200) verdicts.delete(verdicts.keys().next().value); }
    return v;
  }
  async function vet(text, signal) {
    try { return await screen(text, signal); }
    catch (e) { if (['cancelled', 'no_key', 'bad_key', 'no_credit', 'rate_limited', 'network'].indexOf(e && e.code) >= 0) throw e; return 'unknown'; }
  }
  /* a line of the story read aloud. Same key, same host, charged by the character */
  async function speech(model, voice, text, speed, signal) {
    const m = byId(models.voice, model) || { inUsd: 3.5, fmt: 'mp3' };
    const res = await vfetch('/audio/speech', { model: model, voice: voice, input: text, response_format: m.fmt, speed: speed }, signal);
    const bytes = await res.arrayBuffer();
    if (!bytes.byteLength) throw { code: 'empty_completion' };
    spend.usd += text.length * (m.inUsd || 0) / 1e6; saveSpend();
    return bytes;
  }
  async function toEnglish(text, signal) {
    if (!FOREIGN.test(text)) return text;
    if (english.has(text)) return english.get(text);
    const out = str(await ask('You translate text into plain English for an image generator. Reply with the translation only. Keep every detail and add nothing.', text.slice(0, 1800), signal), 1900);
    if (!out) throw { code: 'empty_completion' };
    english.set(text, out); if (english.size > 100) english.delete(english.keys().next().value);
    return out;
  }
  async function checkKey() {
    try {
      await vfetch('/chat/completions', { model: textModel(), messages: [{ role: 'user', content: 'Reply with the single word OK.' }], max_completion_tokens: 32, venice_parameters: { include_venice_system_prompt: false, disable_thinking: true } });
      keyBad = false; keyMsg = 'Key works. It is ' + (keepsNothing ? 'forgotten when you close the page' : 'kept in this browser') + ' and sent only to Venice.';
    } catch (e) {
      keyBad = e.code === 'bad_key' || e.code === 'no_credit';
      keyMsg = e.code === 'bad_key' ? 'Venice rejected that key. Check it and paste it again.'
        : e.code === 'no_credit' ? 'The key is valid, but the Venice balance is empty.'
        : e.code === 'network' ? (reach === 'blocked' ? 'This viewer blocks Venice, so the key can’t be used in it.' : 'Saved. Venice couldn’t be reached to check it, so the first scene will tell.')
        : 'Saved. Venice answered the check with an error, so the first scene will tell.';
    }
    renderKey(); renderTitle();
  }
  const SIZE = { wide: [1280, 720], tall: [832, 1216], square: [1024, 1024] };
  const RATIO = { wide: ['16:9', '3:2', '4:3', '21:9'], tall: ['2:3', '3:4', '4:5', '9:16'], square: ['1:1', '4:5', '5:4', '4:3'] };
  const frameName = (v) => { v = low(v); return SIZE[v] ? v : /^(portrait|vertical|9:16|2:3|3:4)$/.test(v) ? 'tall' : /^(landscape|horizontal|16:9|3:2|4:3)$/.test(v) ? 'wide' : v === '1:1' ? 'square' : ''; };
  const imageSpec = (id) => byId(models.image, id) || { id: id, name: id, lim: 1500, div: 8, ar: null, res: null, usd: 0.01 };
  /* Safe mode is on in every tone, and there is no setting for it. A picture that still comes back blurred is not kept */
  async function makeImage(id, prompt, negative, opts) {
    const m = imageSpec(id), frame = SIZE[opts.frame] ? opts.frame : 'wide';
    const body = { model: id, prompt: prompt.slice(0, m.lim), format: 'webp', return_binary: true, hide_watermark: true, safe_mode: true };
    if (m.ar) {
      body.aspect_ratio = RATIO[frame].find((a) => m.ar.indexOf(a) >= 0) || m.ar[0];
      if (m.res && m.res.indexOf('1K') >= 0) body.resolution = '1K';
    } else {
      const fit = (n) => Math.max(m.div, Math.round(n / m.div) * m.div);
      body.width = fit(SIZE[frame][0]); body.height = fit(SIZE[frame][1]);
      if (negative) body.negative_prompt = negative.slice(0, 600);
    }
    let res;
    try { res = await vfetch('/image/generate', body, opts.signal); }
    catch (e) {
      if (e.code !== 'bad_request') throw e;
      delete body.negative_prompt; delete body.hide_watermark; delete body.resolution;
      res = await vfetch('/image/generate', body, opts.signal);
    }
    if (res.headers.get('x-venice-is-content-violation') === 'true') throw { code: 'refused' };
    const blob = await res.blob();
    if (!blob || !blob.size) throw { code: 'empty_completion' };
    spend.pics++; spend.usd += m.usd || 0; saveSpend();
    if (res.headers.get('x-venice-is-blurred') === 'true') throw { code: 'bare' };
    return { blob: blob, model: id };
  }
  /* what one picture costs when it is drawn from this many others */
  const likeUsd = (t, n) => (t.usd || 0) + Math.max(0, n - t.free) * t.each;
  /* a picture from words and pictures together. Safe mode stays on whatever the tone */
  async function makeLike(id, prompt, images, frame, signal) {
    const m = imageSpec(id), t = m.twin;
    const body = { modelId: t.id, prompt: prompt.slice(0, t.lim), images: images, output_format: 'png', safe_mode: true };
    if (t.ar) body.aspect_ratio = RATIO[SIZE[frame] ? frame : 'wide'].find((a) => t.ar.indexOf(a) >= 0) || t.ar.find((a) => a !== 'auto') || 'auto';
    if (t.res && t.res.indexOf('1K') >= 0) body.resolution = '1K';
    let res;
    /* a model that won't take the request at all isn't asked again on this visit */
    try { res = await vfetch('/image/multi-edit', body, signal); } catch (e) { if (e.code === 'bad_request') m.twin = null; throw e; }
    const blob = await res.blob();
    if (!blob || !blob.size) throw { code: 'empty_completion' };
    spend.pics++; spend.usd += likeUsd(t, images.length); saveSpend();
    if (res.headers.get('x-venice-is-content-violation') === 'true' || res.headers.get('x-venice-is-blurred') === 'true') throw { code: 'refused' };
    return { blob: blob, model: id };
  }

