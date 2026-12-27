  /* ---------- dice ---------- */
  function rollParts(c) {
    const lvl = levelNow(), parts = [{ name: cap(c.stat), v: state.pc.stats[c.stat] || 0 }];
    if (RISK[c.risk]) parts.push({ name: cap(c.risk), v: RISK[c.risk] });
    /* what the hour does: mischief goes better late, and careful work goes worse */
    if (c.kind === 'mischief') parts.push({ name: 'Mischief ' + LEVEL[lvl], v: MISCHIEF_MOD[lvl] });
    if (c.kind === 'focus') parts.push({ name: 'Focus ' + LEVEL[lvl], v: FOCUS_MOD[lvl] });
    if (c.bonus) parts.push({ name: c.bonus > 0 ? 'Good angle' : 'Bad footing', v: c.bonus });
    return parts;
  }
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function die(n) {
    const d = el('span', 'die'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Die showing ' + n);
    for (let i = 0; i < 9; i++) d.append(el('i', PIPS[n].indexOf(i) >= 0 ? 'on' : ''));
    return d;
  }
  function setDie(d, n) { Array.prototype.forEach.call(d.children, (p, i) => { p.className = PIPS[n].indexOf(i) >= 0 ? 'on' : ''; }); d.setAttribute('aria-label', 'Die showing ' + n); }
  function modList(parts) {
    const ul = el('ul', 'mods');
    parts.forEach((p) => ul.append(el('li', p.v > 0 ? 'pos' : p.v < 0 ? 'neg' : '', p.name + ' ' + sign(p.v))));
    return ul;
  }
  /* the card is pink for mischief and blue for focus, so the kind of roll shows before a word is read */
  const cardOf = (kind) => el('div', 'docket' + (kind === 'mischief' || kind === 'focus' ? ' ' + kind : ''));
  function rollCard(c) {
    const box = cardOf(c.kind);
    box.append(el('h3', '', cap(c.stat) + ' check'));
    const what = el('p', 'what', c.label); what.dir = 'auto'; box.append(what);
    box.append(modList(rollParts(c)));
    const btn = el('button', 'rollbtn', 'Roll two dice'); btn.type = 'button'; btn.id = 'rollBtn';
    btn.addEventListener('click', () => doRoll(box, btn));
    box.append(btn, el('p', 'odds', '10 or more is clean, 7 to 9 is messy, 6 or less goes bad.'));
    return box;
  }
  const VERDICT = { CLEAN: 'You do it', MESSY: 'You do it, at a cost', BAD: 'It goes wrong' };
  function rollResult(e) {
    const box = cardOf(e.kind);
    box.append(el('h3', '', cap(e.stat) + ' check'));
    const what = el('p', 'what', e.label); what.dir = 'auto'; box.append(what);
    const row = el('div', 'throw'); row.append(die(e.d1), die(e.d2));
    const rest = e.parts.map((p) => sign(p.v)).join(' ');
    row.append(el('span', 'sum', (rest ? rest + ' ' : '') + '= ' + e.total));
    box.append(row, modList(e.parts));
    const v = el('p', 'verdict ' + e.tier.toLowerCase());
    v.append(el('b', '', cap(e.tier.toLowerCase())), el('small', '', VERDICT[e.tier] + (e.twist ? '. Doubles ' + LEVEL[e.level] + ': something nobody planned happens too' : '') + '.'));
    box.append(v);
    return box;
  }
  function doRoll(box, btn) {
    const c = state.pending;
    if (!c || busy) return;
    busy = true; btn.disabled = true; renderComposer(); Sound.play('dice');
    const d1 = d6(), d2 = d6(), lvl = levelNow(), parts = rollParts(c);
    const total = d1 + d2 + parts.reduce((a, p) => a + p.v, 0);
    const tier = total >= 10 ? 'CLEAN' : total >= 7 ? 'MESSY' : 'BAD';
    const twist = isTwist([d1, d2], lvl);
    const finish = () => {
      state.log.push({ t: 'roll', stat: c.stat, kind: c.kind, label: c.label, d1: d1, d2: d2, parts: parts, total: total, tier: tier, twist: twist, level: lvl });
      state.pending = null; busy = false;
      const mods = parts.map((p) => p.name + ' ' + signA(p.v)).join(', ');
      runTurn('[ROLL] ' + c.stat.toUpperCase() + ' check, "' + c.label + '". Dice ' + d1 + ' and ' + d2 + '; ' + mods + '; total ' + total + '. Result: ' + tier + (twist ? ' with a TWIST' : '') + '. Narrate the outcome now and record what changed.');
    };
    if (calm()) { finish(); return; }
    const row = el('div', 'throw'), a = die(1), b = die(1);
    a.classList.add('tumble'); b.classList.add('tumble'); row.append(a, b);
    box.insertBefore(row, btn);
    let n = 0;
    const t = setInterval(() => {
      setDie(a, d6()); setDie(b, d6());
      if (++n >= 9) { clearInterval(t); setDie(a, d1); setDie(b, d2); a.classList.remove('tumble'); b.classList.remove('tumble'); setTimeout(finish, 420); }
    }, 70);
  }

