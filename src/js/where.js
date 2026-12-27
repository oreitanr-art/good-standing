  /* ---------- where the page was opened ----------
     An app that shows this file in a viewer of its own may put it in a frame, keep nothing, block forms and downloads, and block every other
     site, Venice included. None of that can be got around from in here, so the title says it before anyone makes a character */
  const inViewer = (() => { try { return window.self !== window.top; } catch (e) { return true; } })() || /; wv\)/.test(navigator.userAgent); /* wv: the browser Android lends to apps */
  /* a browser that is only full still holds something */
  const keepsNothing = (() => {
    try { localStorage.setItem('goodstanding.try', '1'); localStorage.removeItem('goodstanding.try'); return false; }
    catch (e) { try { return !localStorage.length; } catch (x) { return true; } }
  })();
  const ELSEWHERE = ' Download the file and open it in a browser, such as Chrome.';
  const BLOCKED = 'This viewer blocks Venice, so the game can’t run in it.' + ELSEWHERE;
  /* whether Venice answers: nothing until it is known, then ok, lost or blocked. The browser itself reports a block, and then no connection helps */
  let reach = '';
  document.addEventListener('securitypolicyviolation', (e) => {
    if (e.disposition === 'report' || String(e.blockedURI).indexOf('https://api.venice.ai') !== 0) return;
    reach = 'blocked'; renderTitle();
  });
  function renderWhere() {
    const n = $('whereNote'), lost = reach === 'lost';
    const t = reach === 'blocked' ? BLOCKED
      : lost ? (inViewer ? 'Good Standing can’t reach Venice from inside this viewer.' + ELSEWHERE : 'Good Standing can’t reach Venice. Check your connection, then try again.')
      : !keepsNothing ? ''
      : inViewer ? 'This viewer can’t keep your game, so it’s lost when you close it.' + ELSEWHERE
      : 'This browser can’t keep your game once you close the page. Download a save before you leave, and load it here next time.';
    n.hidden = !t; n.textContent = ''; if (!t) return;
    n.append(el('p', '', t));
    if (lost) { const row = el('div', 'actions'); row.append(btn('ghost', 'Try again', () => { reach = ''; renderTitle(); loadModels(); })); n.append(row); }
  }

  /* Where nothing is kept, a save file is the only way back. The reminder comes three scenes in, and again five scenes after a save or a "Not now" */
  let remindAt = 0, filed = '';
  const unkept = () => keepsNothing && !inViewer && !state.scene && state.world.scenes >= remindAt;
  function keepHint() {
    const n = el('div', 'aside unkept'), row = el('div', 'actions'), later = () => { remindAt = state.world.scenes + 5; renderTools(); };
    n.append(el('p', 'note', 'This browser can’t keep your life once you close the page. Download a save, and load it on the title screen next time.'));
    row.append(btn('ghost', 'Download save', () => { downloadSave(); later(); }), btn('ghost quiet', 'Not now', later)); n.append(row);
    return n;
  }
  if (keepsNothing) window.addEventListener('beforeunload', (e) => { if (state.phase === 'play' && filed !== momentOf() && $('cover').hidden) e.preventDefault(); });
