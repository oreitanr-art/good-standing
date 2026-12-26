  /* ---------- the story so far ----------
     The game master reads the newest lines of the record. What is older goes into a short summary, written by the story model in the background
     and kept on the Ledger, where the player reads and corrects it. A summary always loses something, so it is never hidden, and what people
     remember and the record itself come before it. */
  const RECORD_SENT = 30, RECORD_MOST = 45, TALE_STEP = 10, TALE_MAX = 1600;
  const TALE_RULES = `You keep the running summary of an interactive noir story for its player, who reads it and can correct it. You are given the summary so far and the lines of the record that came after it, oldest first. Write the new summary.
- Second person, past tense, plain prose. Two or three short paragraphs, at most 180 words, in the language of the lines.
- Keep what the summary so far says: the player may have corrected it. Shorten its oldest part when you need the room.
- Say what the character set out to do, what came of it, who matters and how things stand with them, and what is still open.
- Only what is in the lines. No guesses, no new events, no advice, no headings, no lists.
- Be discreet about anything private: that it happened, not how.
Reply with the summary and nothing else.`;
  /* draft: the player's text while they correct it, and what it covers. wait: after a failure, the line of the record at which to try again */
  let taleJob = null, taleNote = '', taleDraft = null, taleWait = 0;
  const paragraphs = (t) => String(t || '').split(/\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  /* no longer than it may be, and never cut inside a sentence */
  function taleText(t) {
    const s = paragraphs(t).join('\n'); if (s.length <= TALE_MAX) return s;
    const cut = s.slice(0, TALE_MAX), end = Math.max(...['.', '!', '?', '\n'].map((x) => cut.lastIndexOf(x)));
    return cut.slice(0, end > TALE_MAX / 2 ? end + 1 : TALE_MAX).trim();
  }
  /* n: how many lines of the record it covers, counted from the very first. own: the player has corrected it */
  function readTale(t, lines) {
    const o = t && typeof t === 'object' ? t : {}, text = typeof o.text === 'string' ? taleText(o.text) : '';
    if (!text || hardStop(text) || (NSFW.test(text) && underage(text))) return { text: '', n: 0, own: 0 };
    return { text: text, n: clamp(num(o.n) | 0, 0, lines), own: o.own ? 1 : 0 };
  }
  /* the lines it doesn't cover yet, without the newest `keep`. The record itself holds the last sixty */
  function untold(keep) { const first = state.lines - state.chronicle.length, from = Math.max(state.tale.n, first), to = state.lines - keep; return to > from ? state.chronicle.slice(from - first, to - first) : []; }
  /* for the game master. Nothing falls between the two: lines wait in the record until the summary has them */
  function recordBlock() {
    const list = state.chronicle.slice(-clamp(state.lines - state.tale.n, RECORD_SENT, RECORD_MOST));
    return (state.tale.text ? '\n[STORY SO FAR] what came before the record, in short\n' + state.tale.text : '') + (list.length ? '\n[RECORD] oldest first\n' + list.map((c) => '- ' + c).join('\n') : '');
  }
  function taleStop() { if (taleJob) taleJob.abort(); taleJob = taleDraft = null; taleNote = ''; taleWait = 0; }
  /* after a move, once ten lines have dropped out of what the game master reads */
  function taleDue() { if (state.phase === 'play' && !state.scene && !taleDraft && state.lines >= taleWait && untold(RECORD_SENT).length >= TALE_STEP) writeTale(false); }
  /* now: the player asked, so it covers everything up to this moment. Otherwise it leaves out what the game master still reads line by line,
     which is also more than undo can take back */
  async function writeTale(now) {
    if (taleJob || !apiKey) return;
    const keep = now ? 0 : RECORD_SENT, news = untold(keep), life = state, was = state.tale, upto = state.lines - keep; if (!news.length) return;
    const job = taleJob = new AbortController(), lastLine = () => state.chronicle[upto - 1 - (state.lines - state.chronicle.length)];
    taleNote = ''; renderTale();
    let text = '', bad = '';
    try {
      const who = state.contacts.filter((p) => !p.lock && (mentions(was.text, p) || news.some((l) => mentions(l, p)))).map((p) => p.name + ', ' + pro(p).s);
      text = cleanTale(await ask(TALE_RULES, '[SUMMARY SO FAR]\n' + (was.text || 'None yet.') + '\n\n[THE LINES AFTER IT]\n' + news.map((l) => '- ' + l).join('\n') + '\n\n[WHO IS WHO] The character is ' + state.pc.name + '.' + (who.length ? ' ' + who.join('. ') + '.' : ''), job.signal, false, 800));
      const v = text.length < 40 ? 'unknown' : await readsAs(text, false, job.signal);
      if (v !== 'clear') bad = v === 'unknown' ? 'That came back empty or gave no clear answer. Try again.' : 'Good Standing can’t keep what the model wrote. Try again, or write it yourself.';
    } catch (e) { bad = ERR[e && e.code] || ERR.upstream_error; }
    while (busy && state === life) await new Promise((r) => setTimeout(r, 60));
    if (taleJob === job) taleJob = null;
    if (state !== life || job.signal.aborted) return;
    /* the player corrected it, or took back a move it tells about, while it was being written */
    const stale = state.tale.text !== was.text || state.tale.n !== was.n || state.lines < upto || lastLine() !== news[news.length - 1];
    if (bad) { taleWait = state.lines + 3; if (now) taleNote = bad; }
    else if (!stale) { const t = { text: text, n: upto, own: 0 }; if (now) { state.tale = t; save(); } else everywhere((s) => { s.tale = Object.assign({}, t); }); }
    renderTale();
  }
  const cleanTale = (t) => taleText(String(t || '').replace(/\[\[\s*STATE\s*\]\][\s\S]*$/i, '').replace(/^\s*#+\s.*$/gm, '').replace(/\*\*/g, '').replace(/^\s*(new |the )?(running )?summary( so far)?\s*:\s*/i, ''));
  const taleUsd = (m) => (1400 * (m.inUsd || 0) + 400 * (m.outUsd || 0)) / 1e6;

  /* ---------- on the Ledger ---------- */
  async function saveTale() {
    const d = taleDraft, life = state, text = taleText(d.text), from = text ? d.n : 0; let v = 'clear', why = '';
    d.busy = 1; taleNote = ''; $('taleText').blur(); renderTale();
    try { if (text) v = await checkEdit(text); } catch (e) { v = ''; why = ERR[e && e.code] || ERR.upstream_error; }
    d.busy = 0; if (state !== life || taleDraft !== d) return;
    if (v !== 'clear') { taleNote = why || (v === 'unknown' ? 'The check on this text gave no clear answer. Try again.' : 'Good Standing can’t keep that. ' + (FIX[v] || FIX.unknown)); renderTale(); return; }
    /* an emptied one starts again from the record. A snapshot from before the lines it covers keeps its own */
    taleDraft = null; taleNote = ''; taleWait = 0;
    everywhere((s) => { if (s.tale.n >= from) s.tale = { text: text, n: from, own: text ? 1 : 0 }; }); renderTale();
  }
  function renderTale() {
    const host = $('taleBox'), t = state.tale, news = untold(0).length, m = byId(models.text, textModel()), usd = m ? taleUsd(m) : 0;
    if (taleDraft && document.activeElement === $('taleText')) return;
    host.textContent = '';
    const note = (text, warn) => { const n = el('p', 'note' + (warn ? ' warn' : ''), text); if (warn) n.setAttribute('role', 'alert'); host.append(n); return n; }, row = el('div', 'actions');
    if (taleDraft) {
      const ta = el('textarea', 'in'), done = btn('ghost', taleDraft.busy ? 'Checking' : 'Save', saveTale);
      ta.id = 'taleText'; ta.rows = 9; ta.maxLength = TALE_MAX; ta.dir = 'auto'; ta.value = taleDraft.text; ta.readOnly = done.disabled = !!taleDraft.busy; ta.setAttribute('aria-label', 'The story so far'); ta.addEventListener('input', () => { if (taleDraft) taleDraft.text = ta.value; });
      host.append(ta); if (taleNote) note(taleNote, true);
      /* tall enough for the text, as far as the screen allows */
      if (ta.scrollHeight) ta.style.height = ta.scrollHeight + 4 + 'px';
      row.append(done, btn('ghost quiet', 'Cancel', () => { taleDraft = null; taleNote = ''; renderTale(); })); host.append(row); return;
    }
    if (t.text) paragraphs(t.text).forEach((x) => { const p = el('p', 'told', x); p.dir = 'auto'; host.append(p); });
    else host.append(el('p', 'empty', 'Nothing written yet.'));
    note(!t.text ? 'The game master only sees the newest part of the record. As that fills up, what came before is written up here for the two of you.' : (t.own ? 'Corrected by you. ' : '') + 'The game master goes by this for everything before the record below. If something is wrong, correct it.');
    if (taleNote) note(taleNote, true);
    if (t.text) row.append(btn('ghost', 'Correct it', () => { taleDraft = { text: t.text, n: t.n }; taleNote = ''; renderTale(); const ta = $('taleText'); ta.focus(); ta.setSelectionRange(0, 0); ta.scrollTop = 0; }));
    if (news >= 3 || taleJob) { const b = btn('ghost', taleJob ? 'Writing' : t.text ? 'Bring it up to date' : 'Write it now', () => writeTale(true)); b.id = 'taleWrite'; b.disabled = !!taleJob || !apiKey; row.append(b); }
    if (row.children.length) host.append(row);
    if (news >= 3 && !taleJob && usd) note((usd < .001 ? 'Less than $0.001' : 'About ' + money(usd)) + ' on Venice.');
  }
