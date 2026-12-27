  /* ---------- reading aloud ----------
     Venice reads the replies on the player's own key: the narrator in one voice, each person's lines in theirs. */
  const KOKORO = 'tts-kokoro', ELEVEN = 'tts-elevenlabs-turbo-v2-5';
  /* The narrator, and voices for people who aren't in the cast. The cast have theirs in story/cast.js, under `own`, and nobody else gets one of
     those. ElevenLabs has too few women for that, so a stranger there may sound like Imogen */
  const VOICE_SET = {
    [KOKORO]: { own: 'kokoro', narrator: 'bm_george', she: ['af_nicole', 'af_aoede', 'af_jessica', 'bf_isabella'], he: ['am_michael', 'am_eric', 'bm_daniel', 'am_onyx', 'am_liam', 'am_puck', 'am_fenrir'], they: ['af_river', 'am_echo', 'bm_fable'] },
    [ELEVEN]: { own: 'eleven', narrator: 'George', she: ['River', 'Rachel'], he: ['Brian', 'Daniel', 'Will', 'Eric', 'Chris', 'Liam'], they: ['River', 'Charlie'] }
  };
  const VOICE_NAMES = { a: 'American', b: 'British', e: 'Spanish', f: 'French', h: 'Hindi', i: 'Italian', j: 'Japanese', p: 'Portuguese', z: 'Chinese' };
  function voiceModel() {
    const has = (id) => id && byId(models.voice, id);
    if (has(state.settings.voiceModel)) return state.settings.voiceModel;
    if (!models.voice.length || has(KOKORO)) return KOKORO;
    return (models.voice.find((m) => !m.away) || models.voice[0]).id;
  }
  const voicesOf = (id) => { const m = byId(models.voice, id); return m ? m.voices : []; };
  function voiceLabel(v) { const m = v.match(/^([a-z])([fm])_(\w+)$/); return m ? cap(m[3]) + ', ' + (VOICE_NAMES[m[1]] || 'other') + (m[2] === 'f' ? ' woman' : ' man') : v; }
  function voiceFor(p) {
    const id = voiceModel(), all = voicesOf(id), set = VOICE_SET[id] || {}, ok = (v) => !!v && (!all.length || all.indexOf(v) >= 0);
    if (!p) return [state.settings.voice, set.narrator, all[0]].find(ok) || 'bm_george';
    if (ok(p.voice)) return p.voice;
    const own = p.cast && castBy(p.cast).voice[set.own]; if (ok(own)) return own;
    let n = 0; for (const c of p.name) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    const list = (set[p.pro] || all).filter(ok);
    return list.length ? list[n % list.length] : voiceFor(null);
  }
  /* who says each quoted line: whoever the paragraph names, else whoever spoke last, else the one person here */
  function voiceParts(text) {
    const parts = [], inScene = state.scene && personById(state.scene.who), here = state.contacts.filter((p) => mentions(text, p));
    let last = inScene || (here.length === 1 ? here[0] : null);
    const push = (who, t) => {
      t = t.replace(/\s+/g, ' ').trim(); if (!/[\p{L}\p{N}]/u.test(t)) return;
      const v = voiceFor(who), p = parts[parts.length - 1];
      if (p && p.voice === v && p.text.length + t.length < 600) p.text += ' ' + t; else parts.push({ voice: v, text: t });
    };
    text.split(/\n+/).forEach((para) => {
      const bits = para.split(/(“[^”]*(?:”|$)|"[^"]*(?:"|$))/), told = bits.filter((b, i) => i % 2 === 0).join(' ');
      const named = state.contacts.filter((p) => mentions(told, p));
      if (named.length === 1) last = named[0];
      bits.forEach((b, i) => {
        if (i % 2 === 0) { (b.match(/[^.!?…]+[.!?…]*["”’)]*\s*|[.!?…]+/g) || []).reduce((acc, s) => { if (acc.length && acc[acc.length - 1].length + s.length < 420) acc[acc.length - 1] += s; else acc.push(s); return acc; }, []).forEach((s) => push(null, s)); return; }
        if (named.length > 1) { const before = bits.slice(0, i).join(' '); let at = -1; named.forEach((p) => { const k = Math.max(before.lastIndexOf(firstName(p)), before.lastIndexOf(p.name)); if (k > at) { at = k; last = p; } }); }
        push(last, b.replace(/[“”"]/g, ''));
      });
    });
    return parts;
  }
  const Voice = (function () {
    let run = 0, st = 'off', id = 0, parts = [], at = 0, src = null, startedAt = 0, offset = 0, stopper = null;
    const kept = new Map();
    const tell = () => renderTools();
    function load(i) {
      const p = parts[i]; if (!p) return null;
      const model = voiceModel(), speed = state.settings.speed, key = [model, p.voice, speed, p.text].join('|');
      if (!kept.has(key)) {
        const got = speech(model, p.voice, p.text, speed, stopper.signal).then((bytes) => Sound.context().decodeAudioData(bytes));
        got.catch(() => kept.delete(key));
        kept.set(key, got); if (kept.size > 60) kept.delete(kept.keys().next().value);
      }
      return kept.get(key);
    }
    async function go(mine) {
      while (at < parts.length) {
        let b;
        try { const first = load(at); const next = load(at + 1); if (next) next.catch(() => 0); b = await first; }
        catch (e) { if (mine === run) { const code = e && e.code; stop(); if (code !== 'cancelled') { toolNote = 'Reading aloud stopped. ' + (ERR[code] || ERR.upstream_error); tell(); } } return; }
        if (mine !== run) return;
        if (st !== 'on') { st = 'on'; tell(); }
        const ac = Sound.context(), here = offset;
        offset = 0;
        const ended = await new Promise((res) => {
          src = ac.createBufferSource(); src.buffer = b; src.connect(Sound.master()); src.onended = () => res(true);
          startedAt = ac.currentTime - here; src.start(0, Math.min(here, b.duration));
        });
        if (mine !== run || !ended) return;
        at++;
      }
      stop();
    }
    function halt() { run++; if (src) { src.onended = null; try { src.stop(); } catch (e) { /* already over */ } src = null; } }
    function stop() { const was = st; halt(); if (stopper) stopper.abort(); stopper = null; st = 'off'; parts = []; at = 0; offset = 0; Sound.duck(false); if (was !== 'off') tell(); }
    /* nothing from a private scene, and nothing that reads as intimate elsewhere */
    const may = (e) => !!e && !e.priv && !NSFW.test(e.text) && !CLOSE_SIGN.test(e.text);
    function read(entry) {
      stop();
      if (!may(entry)) return;
      if (!$('cover').hidden) return;
      if (!apiKey) { toolNote = ERR.no_key; tell(); return; }
      parts = voiceParts(entry.text); if (!parts.length) return;
      id = entry.id; stopper = new AbortController(); st = 'wait'; Sound.context(); Sound.duck(true); tell(); go(run);
    }
    return {
      stop: stop, may: may, status: () => st, entry: () => id,
      toggle: (entry) => {
        if (st === 'off' || id !== entry.id) { read(entry); return; }
        if (st === 'on') { offset = Sound.context().currentTime - startedAt; halt(); st = 'held'; Sound.duck(false); tell(); return; }
        if (st === 'held') { st = 'on'; Sound.duck(true); tell(); go(run); return; }
        stop();
      },
      readLast: () => { const e = lastReply(); if (e) read(e); }
    };
  })();
  /* about what one long reply costs to hear */
  function voiceUsd() { const m = byId(models.voice, voiceModel()); return ((m && m.inUsd) || 3.5) * 1500 / 1e6; }
