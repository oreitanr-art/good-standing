  /* ---------- the tide ---------- */
  const CYCLE = [1, 2, 2, 1, 0, 0];
  const STEP_LABEL = ['Rising tide', 'High water', 'High water', 'Falling tide', 'Slack water', 'Slack water'];
  const LEVEL = ['slack water', 'half tide', 'high water', 'king tide'];
  const DRAW_MOD = [-1, 0, 1, 2];
  const WIRE_MOD = [0, 0, -1, -2];
  const RISK = { standard: 0, risky: -1, desperate: -2 };
  const TURN_LINE = { 'Rising tide': 'The tide is rising', 'High water': 'High water. Draws run strong, wire stutters', 'King tide': 'Sirens across the Wrack. King tide', 'Falling tide': 'The tide is going out', 'Slack water': 'Slack water. The city dries its hands' };

  function baseTide() { const w = state.world, b = CYCLE[w.step]; return b === 2 && w.king ? 3 : b; }
  function baseLabel() { return baseTide() === 3 ? 'King tide' : STEP_LABEL[state.world.step]; }
  function effTide() { const d = DISTRICTS[state.world.district]; return clamp(baseTide() + (d ? d.off : 0), 0, 3); }
  function effOf(w) { const b = CYCLE[w.step] === 2 && w.king ? 3 : CYCLE[w.step], d = DISTRICTS[w.district]; return clamp((b || 0) + (d ? d.off : 0), 0, 3); }
  function forecast() {
    const w = state.world, cur = baseLabel();
    let scenes = 3 - (w.scenes % 3), step = w.step;
    for (let i = 0; i < CYCLE.length; i++) {
      step = (step + 1) % CYCLE.length;
      let label = STEP_LABEL[step];
      if (CYCLE[step] === 2 && (step === 1 ? w.kingNext : w.king)) label = 'King tide';
      if (label !== cur) return { scenes: scenes, label: label };
      scenes += 3;
    }
    return { scenes: scenes, label: cur };
  }
  function turnTide() {
    const w = state.world, before = baseLabel();
    w.step = (w.step + 1) % CYCLE.length;
    if (w.step === 1) { w.king = !!w.kingNext; w.kingNext = false; }
    if (w.step === 3) w.king = false;
    if (w.step === 4) w.kingNext = Math.random() < 0.25;
    const now = baseLabel();
    if (now !== before) {
      state.log.push({ t: 'sys', text: TURN_LINE[now] || now });
      Water.surge(); Sound.play(now === 'King tide' ? 'siren' : 'surge');
      state.events.push('The tide has turned. It is now ' + now + ' across the city. Work it into the scene.');
    }
  }
  function tideSentence() {
    const w = state.world, eff = effTide(), f = forecast();
    let s = baseLabel() + ' across the city';
    if (eff !== baseTide()) s += '; here in ' + DISTRICTS[w.district].name + ' it runs as ' + LEVEL[eff];
    s += '. Here draws get ' + signA(DRAW_MOD[eff]) + ' and tech gets ' + signA(WIRE_MOD[eff]) + '. It turns to ' + f.label + ' in ' + f.scenes + ' scene' + (f.scenes === 1 ? '' : 's') + '.';
    if (w.kingNext && f.label !== 'King tide') s += ' The next high water is forecast as a king tide.';
    return s;
  }

