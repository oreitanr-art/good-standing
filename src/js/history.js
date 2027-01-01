  /* ---------- going back: undo, other takes, edits ----------
     Snapshots are kept in memory only, as text. A move is what the player does plus everything that follows from it, its roll
     included, so taking a move back returns every number, and asking for another take never re-rolls the dice. What a life is called stays out
     of them: it can become a second life in the middle of a move, and nothing may bring the old name back. */
  const UNDO_CAP = 10, TAKE_CAP = 3, NOT_STORY = ['gid', 'split', 'settings', 'adult', 'phase', 'savedAt', 'faces', 'kept', 'hands'];
  /* redoing: while a reply is written again the story has stepped back, and nothing is saved until it is whole once more */
  let past = [], takes = null, redoing = false;
  const seen = new Map();
  function forgetPast() { past = []; takes = null; seen.clear(); }
  function freeze() { const s = {}; Object.keys(state).forEach((k) => { if (NOT_STORY.indexOf(k) < 0) s[k] = state[k]; }); return JSON.stringify(s); }
  function restore(json) {
    const s = JSON.parse(json), pc = state.pc, seq = state.seq;
    /* the picture queue holds on to these objects, so they stay the same ones. Portrait, appearance and clothes are the player's, not the story's */
    const mine = { portrait: pc.portrait, picLook: pc.picLook, wear: pc.wear };
    state.log.forEach((e) => { if (e.t === 'gm') seen.set(e.id, e); });
    Object.keys(pc).forEach((k) => { delete pc[k]; });
    s.pc = Object.assign(pc, s.pc, mine);
    s.log = s.log.map((e) => (e.t === 'gm' && seen.get(e.id)) || e);
    Object.assign(state, s);
    state.seq = Math.max(seq, s.seq); state.lastRequest = null; faultMsg = '';
  }
  /* called just before the player's move goes into the log */
  function mark(text) { jarReset(); if (takes) { takes.pair = null; takes.offer = ''; } past.push({ was: freeze(), text: text || '', takes: takes }); if (past.length > UNDO_CAP) past.shift(); takes = null; }
  function undo() {
    if (busy || !past.length) return;
    const m = past.pop();
    Voice.stop(); jarReset(); restore(m.was); takes = m.takes;
    const act = $('act');
    if (m.text) act.value = m.text;
    save(); render(); growInput();
  }
  const canTake = () => !!takes && !busy && !state.lastRequest && !jarWaits();
  /* second: another story model to write this one, see second.js */
  function anotherTake(second) {
    if (!canTake() || takes.list.length >= TAKE_CAP) return;
    Voice.stop();
    takes.list[takes.at] = freeze(); takes.pair = second ? [] : null; takes.offer = '';
    restore(takes.before);
    runTurn(takes.req, takes, second);
  }
  function showTake(i, offer) {
    if (!canTake() || !takes.list[i] || i === takes.at) return;
    Voice.stop();
    takes.list[takes.at] = freeze(); takes.offer = offer || '';
    restore(takes.list[i]); takes.at = i;
    /* a second model's reply gets its picture once it is in the story */
    const e = lastReply(); if (e && e.due) { delete e.due; if (state.settings.pics !== 'off') drawScene(e); }
    save(); render();
  }
  /* what the player changes by hand holds in every snapshot too, so undo never takes it away */
  function everywhere(change) {
    const again = (json) => { const s = JSON.parse(json); change(s); return JSON.stringify(s); };
    const all = (t) => { if (t) { t.before = again(t.before); t.list = t.list.map(again); } };
    change(state);
    past.forEach((m) => { m.was = again(m.was); all(m.takes); });
    all(takes);
    save();
  }
  function rewriteReply(id, text) {
    everywhere((s) => {
      const e = s.log.find((x) => x.t === 'gm' && x.id === id); if (e) e.text = text;
      const t = s.turns.find((x) => x.id === id);
      if (t) { const i = t.content.search(/\n?\[\[\s*STATE\s*\]\]/i); t.content = text + (i >= 0 ? t.content.slice(i) : ''); }
    });
  }
  /* what the player types into the story by hand passes the same checks as what the game master writes */
  async function checkEdit(text, close) { const v = await readsAs(text, close); return v === 'never' ? 'clear' : v; }
  async function readsAs(text, close, signal) {
    if (hardStop(text) || ((close || NSFW.test(text)) && underage(text))) return 'minor';
    return !close && !closeness(text) && inEnglish(text) ? 'clear' : vetStory(text, signal);
  }
  const noteOk = (t) => !underage(t) && !hardStop(t);
