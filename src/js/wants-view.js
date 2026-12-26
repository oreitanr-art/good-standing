  /* ---------- the wants and limits sheet ---------- */
  function chips(host, name, list, keys, onPick) {
    host.textContent = '';
    list.forEach((o) => {
      const on = keys.indexOf(o[0]) >= 0, lab = el('label', on ? 'on' : ''), inp = el('input'); inp.type = 'checkbox'; inp.id = name + '-' + o[0]; inp.checked = on;
      inp.addEventListener('change', () => { lab.classList.toggle('on', inp.checked); onPick(list.map((x) => x[0]).filter((k) => $(name + '-' + k).checked)); });
      lab.append(inp, document.createTextNode(o[1])); host.append(lab);
    });
  }
  function drawWants() {
    const put = (k) => (v) => { wants[k] = v; saveWants(); };
    chips($('wsWho'), 'wsWho', WHO, wants.who, put('who'));
    chips($('wsLikes'), 'wsLikes', LIKES, wants.likes, put('likes'));
    chips($('wsNever'), 'wsNever', NEVERS, wants.never, put('never'));
    const one = (id, list, k) => seg($(id), id, list, wants[k], (v) => { wants[k] = v; saveWants(); one(id, list, k); });
    one('wsPace', PACES, 'pace'); one('wsWords', WORDING, 'words'); one('wsLead', LEADS, 'lead');
    $('wsLikesOwn').value = wants.likesOwn; $('wsNeverOwn').value = wants.neverOwn; $('wsLikesWarn').hidden = true;
  }
  function openWants() { drawWants(); $('wantsSheet').showModal(); $('wantsSheet').scrollTop = 0; document.body.classList.add('wanting'); scenery(); }
  function renderWantsLine() {
    const who = named(WHO, wants.who), likes = named(LIKES, wants.likes), nevers = neverList();
    const t = [who.length ? 'Interested in ' + listed(who) + '.' : '', likes.length ? 'Enjoys ' + listed(likes) + '.' : '', wants.likesOwn ? 'More in your own words.' : '', nevers.length ? 'Never: ' + nevers.join(', ') + '.' : ''].filter(Boolean).join(' ');
    ['wantsLine', 'cWantsLine'].forEach((id) => { $(id).textContent = t || 'Nothing written yet, so the game master will guess.'; });
  }
  function wireWants() {
    ['wantsBtn', 'cWantsBtn'].forEach((id) => $(id).addEventListener('click', openWants));
    $('wsLikesOwn').addEventListener('change', () => { const v = $('wsLikesOwn').value, bad = underage(v); $('wsLikesWarn').hidden = !bad; if (!bad) { wants.likesOwn = fixWants({ likesOwn: v }).likesOwn; saveWants(); } });
    $('wsNeverOwn').addEventListener('change', () => { wants.neverOwn = fixWants({ neverOwn: $('wsNeverOwn').value }).neverOwn; saveWants(); });
    $('wsDone').addEventListener('click', () => $('wantsSheet').close());
    $('wsClear').addEventListener('click', () => { wants = fixWants(null); try { localStorage.removeItem(LS_WANTS); } catch (e) { /* nothing kept */ } drawWants(); });
    $('wantsSheet').addEventListener('close', () => { document.body.classList.remove('wanting'); scenery(); renderWantsLine(); Safe.kept(); if (state.phase === 'play' && state.pc) renderComposer(); });
  }
