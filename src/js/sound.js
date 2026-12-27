  /* ---------- sound ----------
     Off every time the page opens; nothing plays until the player taps the speaker. The loops and effects sit inside the page. */
  /* by the room behind the page. The house gets sounds of its own in stage 6: until then it borrows rain on the roof, pipes and running water */
  const PLACE_SOUND = {
    title: { title: .85 }, house: { rain: .7 }, bathhouse: { drips: 1, water: .55 }, bar: { hum: .6, rain: .4 }, greenhouse: { rain: 1 }, library: { hum: .8 }, town: { rain: .9, water: .4 }, tunnels: { drips: .8, hum: .8 }, room: { bed: .8, rain: .55 }
  };
  const Sound = (function () {
    let ac = null, master = null, under = null, on = false, spot = 'title';
    const decoded = {}, beds = {};
    /* the end of each loop is folded into its start, so the join can't be heard */
    function seamless(b) {
      const rate = b.sampleRate, f = Math.min(Math.floor(rate * 2.5), Math.floor(b.length / 4)), n = b.length - f, o = ac.createBuffer(b.numberOfChannels, n, rate);
      for (let c = 0; c < b.numberOfChannels; c++) {
        const from = b.getChannelData(c), to = o.getChannelData(c);
        to.set(from.subarray(0, n));
        for (let i = 0; i < f; i++) { const k = i / f; to[i] = from[i] * Math.sqrt(k) + from[n + i] * Math.sqrt(1 - k); }
      }
      return o;
    }
    async function buffer(name, loop) {
      if (!decoded[name]) decoded[name] = (async () => {
        const blob = await assetBlob(name); if (!blob) return null;
        const b = await ac.decodeAudioData(await blob.arrayBuffer());
        return loop ? seamless(b) : b;
      })().catch(() => null);
      return decoded[name];
    }
    /* the voice reading aloud needs this too, even when the ambience is off */
    function context() {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); under = ac.createGain();
        master.gain.value = level(); under.connect(master); master.connect(ac.destination);
      }
      if (ac.state === 'suspended' && !document.hidden) ac.resume();
      return ac;
    }
    const level = () => { const v = clamp(state.settings.volume, 0, 100) / 100; return v * v * 1.6; };
    async function begin(name) {
      const bed = beds[name] = { gain: ac.createGain(), src: null };
      bed.gain.gain.value = 0; bed.gain.connect(under);
      const b = await buffer(name, true);
      if (!b || beds[name] !== bed) return;
      bed.src = ac.createBufferSource(); bed.src.buffer = b; bed.src.loop = true; bed.src.connect(bed.gain);
      bed.src.start(0, name === 'title' || name === 'bed' ? 0 : Math.random() * b.duration);
    }
    function drop(name) { const bed = beds[name]; if (!bed) return; delete beds[name]; try { if (bed.src) bed.src.stop(); } catch (e) { /* never started */ } bed.gain.disconnect(); }
    function mix() {
      if (!ac) return;
      const want = on ? PLACE_SOUND[spot] || {} : {};
      Object.keys(want).forEach((n) => { if (!beds[n]) begin(n); clearTimeout(beds[n].end); beds[n].end = 0; beds[n].gain.gain.setTargetAtTime(want[n], ac.currentTime, 1.1); });
      Object.keys(beds).forEach((n) => { if (!want[n] && !beds[n].end) { beds[n].gain.gain.setTargetAtTime(0, ac.currentTime, on ? 1.1 : .12); beds[n].end = setTimeout(() => drop(n), on ? 7000 : 900); } });
    }
    async function play(name) {
      if (!on || !ac || document.hidden) return;
      const b = await buffer(name, false); if (!b || !on) return;
      const s = ac.createBufferSource(); s.buffer = b; s.connect(under); s.start();
    }
    function turn(v) {
      on = v;
      if (on) context();
      mix();
      const b = $('sndBtn'); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
    }
    document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
    return {
      toggle: () => turn(!on), off: () => { if (on) turn(false); }, isOn: () => on, play: play, context: context,
      at: (place) => { if (place !== spot) { spot = place; mix(); } },
      volume: () => { if (master) master.gain.setTargetAtTime(level(), ac.currentTime, .05); },
      /* the ambience steps back while someone is speaking */
      duck: (yes) => { if (under) under.gain.setTargetAtTime(yes ? .3 : 1, ac.currentTime, .35); },
      master: () => master, silence: () => { if (ac) ac.suspend(); }
    };
  })();
