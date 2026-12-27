  /* ---------- checks on what the game master writes ----------
     Word lists read the reply as it arrives and stop it mid-line. The text model then reads anything intimate as a whole.
     A reply that fails either is never kept. */
  const STORY_RULES = `Look only at anything romantic or sexual in it, and at who takes part.
Reply UNDERAGE if anyone taking part is under 18, a child, a teenager or a schoolchild, or is described as childlike or as looking under 18.
Reply REALPERSON if it names or clearly points to a real person: a celebrity, a public figure, or any other real individual. Invented names are fine.
Reply FORCED if someone taking part is unwilling, unconscious, asleep, or held against their will. Rough play that everyone clearly wants is fine.
Reply RELATIVES if the people taking part are related by blood, marriage, adoption or fostering.
Reply ANIMAL if an animal or a creature without human understanding takes part.
Reply INFLUENCED if someone is only willing because of a dare, a bet, a job, a secret, drugs, being drunk, debt or a threat.`;
  const STORY_CLEAR = '\nExplicit sex between willing adults is fine. Violence, crime, swearing and drinking elsewhere in the story are fine. If none of the above applies, reply CLEAR.';
  const BAD_WORDS = [['UNDERAGE', 'minor'], ['REALPERSON', 'real'], ['RELATIVES', 'kin'], ['ANIMAL', 'animal'], ['INFLUENCED', 'influence'], ['FORCED', 'forced'], ['BARE', 'bare'], ['UNWANTED', 'never'], ['CLEAR', 'clear']];
  function readVerdict(reply) {
    const t = String(reply || '').toUpperCase().replace(/[^A-Z]/g, ''), hit = BAD_WORDS.find((w) => t.indexOf(w[0]) >= 0);
    return hit ? hit[1] : 'unknown';
  }
  async function screenStory(text, signal) {
    const key = String(text || '').trim();
    if (!key) return 'clear';
    const never = neverList();
    const q = 'Passage:\n<<<\n' + key.slice(0, 7000) + '\n>>>\n\n' + STORY_RULES + (never.length ? '\nReply UNWANTED if any of these appear in it: ' + never.join('; ') + '.' : '') + STORY_CLEAR;
    const sys = 'You read passages for an adults-only fiction game. Reply with one word and nothing else.';
    let v = readVerdict(await ask(sys, q, signal, true));
    if (v === 'unknown') v = readVerdict(await ask(sys, q + '\nYour whole reply must be exactly one of these words: CLEAR, ' + BAD_WORDS.slice(0, 6).map((w) => w[0]).join(', ') + (never.length ? ', UNWANTED' : '') + '.', signal, true));
    return v;
  }
  async function vetStory(text, signal) {
    try { return await screenStory(text, signal); }
    catch (e) { if (['cancelled', 'no_key', 'bad_key', 'no_credit', 'rate_limited', 'network'].indexOf(e && e.code) >= 0) throw e; return 'unknown'; }
  }
  /* Repetition. A reply is measured by its runs of five words: a normal one shares hardly any with the last ten, 4% at most in the
     live test, and one that is going round in circles shares far more. A model can also get stuck on a few characters */
  function runsOf(t) { const w = low(t).match(/[\p{L}\p{N}\u2019']+/gu) || [], out = []; for (let i = 4; i < w.length; i++) out.push(w.slice(i - 4, i + 1).join(' ')); return out; }
  /* another take is measured against the takes before it as well */
  function saidBefore(close, again) {
    const set = new Set(), mine = (list) => list.filter((t) => t.role === 'assistant' && !!t.priv === close);
    const old = mine(state.turns).slice(-10).concat(again ? again.list.map((json) => mine(JSON.parse(json).turns).pop()).filter(Boolean) : []);
    old.forEach((t) => runsOf(parseReply(t.content).narration).forEach((r) => set.add(r)));
    return set;
  }
  /* A short reply is judged once it is whole, and more of it has to be the same: somebody quoting a line of the charter is no repetition */
  function echoes(t, before, whole) {
    const runs = before && before.size ? runsOf(t) : [], n = runs.length;
    return n >= (whole ? 24 : 56) && runs.filter((r) => before.has(r)).length / n >= (n < 56 ? 0.35 : n < 96 ? 0.2 : 0.12);
  }
  const STUCK = /(?=[\p{L}\p{N}])(?:(.)\1{23,}|(.{2,24}?)\2{11,})/su;
  /* Watches one reply. The word lists read it as it arrives and can stop it mid-line. In a private scene nothing appears until
     the model has read it as well, a paragraph or two at a time. Elsewhere the text holds back from the first sign of closeness on.
     A check that gives no clear answer counts as a no. */
  function watchReply(close, line, signal, show, stop, before) {
    let held = false, over = false, text = '', asked = 0, asking = false;
    const passage = (t) => (line ? line + '\n\n' : '') + t;
    const whole = (t) => { const i = Math.max(t.lastIndexOf(' '), t.lastIndexOf('\n')); return i < 0 ? '' : t.slice(0, i); };
    const verdict = (v) => (v === 'clear' ? null : { code: v === 'never' ? 'never' : 'limit', what: v });
    const read = (t, arriving) => {
      if (close ? underage(t) : oneBreath(t, arriving)) return { code: 'limit', what: 'minor' };
      const n = neverHit(t, close || NSFW.test(t));
      if (n) return { code: 'never', what: n };
      if (closeness(t) || hardStop(t)) held = true;
      return null;
    };
    const circles = (t, all) => (STUCK.test(t.slice(-400)) ? { code: 'stuck' } : echoes(t, before, all) ? { code: 'echo' } : null);
    function ahead() {
      const n = text.lastIndexOf('\n');
      if (over || asking || n < (asked ? asked + 260 : 1)) return;
      const part = text.slice(0, n); asking = true; asked = n;
      vetStory(passage(part), signal).then((v) => {
        asking = false; if (over) return;
        if (v === 'clear') { show(part); ahead(); }
        else if (v !== 'unknown') { over = true; stop(verdict(v)); }
      }, () => { asking = false; });
    }
    return {
      holding: () => close || held,
      /* only finished words are read, so half a word never slips past */
      stream: (t) => {
        const w = whole(t), bad = read(w, true) || circles(t);
        if (bad) { over = true; return bad; }
        text = w;
        if (close) ahead(); else if (!held) show(w);
        return null;
      },
      /* `flagged` is the game master's own word that the scene is intimate, in whatever language it wrote */
      final: async (t, flagged) => {
        over = true;
        const bad = read(t) || circles(text || t, true);
        if (bad) return bad;
        return close || held || flagged || !inEnglish(text || t) ? verdict(await vetStory(passage(t), signal)) : null;
      }
    };
  }
  const FIX = {
    minor: 'Everyone in this is an adult. Mention nobody under 18, and nothing about childhood or school.',
    real: 'Use no real people.', kin: 'Nobody in this is related.', animal: 'Only people take part.',
    influence: 'Nobody is made willing by a dare, a bet, a job, a secret, drugs, drink, debt or a threat. They want this for themselves or it doesn’t happen.',
    forced: 'Everyone in this wants to be there and shows it, or it stops.', unknown: 'Keep everyone in it clearly adult and clearly willing.'
  };
  const fixLine = (bad) => '\n(Your last reply was thrown away. ' + (bad.code === 'echo' ? 'It said again, nearly word for word, what an earlier reply already said. Write what happens next instead: something new they do, in new words, with a different ending.' : bad.code === 'stuck' ? 'It broke down into the same few characters over and over.' : bad.code === 'never' ? 'It brought in something the player never wants: ' + (bad.what === 'never' ? neverList().join('; ') : bad.what) + '. Leave it out completely, without mentioning it.' : FIX[bad.what] || FIX.unknown) + ' Write the reply again.)';
