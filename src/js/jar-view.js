  /* ---------- the Dare Jar on the page ---------- */
  function jarIcon() {
    const s = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    s.append(sv('path', { d: 'M7 3h10v3H7z' }), sv('path', { d: 'M6 8h12a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-9a2 2 0 0 1 2-2z' }), sv('path', { d: 'M8 17l4-2 4 2M8 13l5 1', class: 'slip' })); return s;
  }
  function jarCard() {
    const d = dareOn(), box = el('div', 'docket jar'), row = el('div', 'actions'), a = jarNow.answer, off = busy; box.id = 'jarCard';
    const add = (id, cls, text, on, dead) => { const b = btn(cls, text, on); b.id = id; b.disabled = !!dead || off; row.append(b); return b; };
    const head = el('h3', '', d ? 'From the Jar' : 'The Dare Jar'); head.prepend(jarIcon()); box.append(head);
    if (!d) {
      if (jarNow.writing) {
        const ta = el('textarea', 'in'); ta.id = 'jarText'; ta.rows = 2; ta.maxLength = DARE_MAX; ta.dir = 'auto'; ta.value = jarNow.draft; ta.disabled = off; ta.placeholder = 'Wear a crown to breakfast';
        ta.addEventListener('input', () => { jarNow.draft = ta.value; });
        const lab = el('label', '', 'Your dare'); lab.htmlFor = 'jarText'; box.append(lab, ta);
        add('jarAdd', 'primary', jarNow.reading ? 'Reading it' : 'Put it in the Jar', () => writeDare(ta.value)); add('jarBack', 'ghost', 'Back', () => { jarNow.writing = false; jarNow.note = ''; render(); });
      } else {
        box.append(el('p', '', 'Draw a dare. Do it, or pass and do a chore.' + (state.jar.chores ? ' Chores so far: ' + state.jar.chores + '.' : '')));
        add('jarDraw', 'primary', 'Draw', drawDare); add('jarWrite', 'ghost', 'Write one', () => { jarNow.writing = true; jarNow.note = ''; render(); $('jarText').focus(); }); add('jarClose', 'ghost', 'Close', closeJar);
      }
    } else {
      const what = el('p', 'what', d.text); what.dir = 'auto'; box.append(what, el('p', 'pays', PAYS[d.pays]));
      const who = a && personById(a.who), near = d.with ? jarPeople(d) : [];
      if (who) {
        const q = el('p', 'answer'), f = tinyFace(who); q.dir = 'auto'; if (f) q.append(f);
        const w = el('span'); w.append(el('b', '', firstName(who) + (a.yes ? ' says yes. ' : ' says no. ')), document.createTextNode(a.says ? '“' + a.says.replace(/^["“]|["”]$/g, '') + '”' : 'There was no clear answer, and that counts as a no.')); q.append(w); q.setAttribute('role', 'status'); box.append(q);
      } else if (d.with && near.length) {
        box.append(el('p', '', jarNow.asking ? firstName(personById(jarNow.asking)) + ' is thinking about it.' : 'Who do you ask? A no costs nobody anything.'));
        const list = el('div', 'askrow');
        near.forEach((p) => { const b = btn('alone', firstName(p), () => askDare(p)), f = tinyFace(p); b.dataset.ask = p.id; b.disabled = off; if (f) b.prepend(f); list.append(paintDoor(b, p)); });
        box.append(list);
      } else if (d.with) box.append(el('p', '', 'Nobody is here who can be asked right now.'));
      if ((who && !a.yes) || (d.with && !near.length)) { add('jarAgain', 'primary', 'Draw again', drawDare); add('jarLeave', 'ghost', 'Enough for now', leaveJar); }
      else { add('jarDo', 'primary', 'Do it', doDare, d.with && !jarPartner(d)); add('jarPass', 'ghost', 'Pass, and do a chore', passDare); }
    }
    if (jarNow.note) { const n = el('p', 'note warn', jarNow.note); n.setAttribute('role', 'alert'); box.append(n); }
    box.append(row); return box;
  }
