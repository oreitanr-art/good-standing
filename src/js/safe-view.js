  /* ---------- what the player sees of the safe ----------
     A line on the title while it looks, or when something is wrong. A key tag under More that says how things stand, with the earlier moments of
     this life, the icon for the home screen and the way out. In the story only a word when there is something to do about it. */
  Object.assign(Safe, (function () {
    const how = Safe.how, LATE = 600000, hour = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), many = (n, one, more) => (n === 1 ? '1 ' + one : n + ' ' + more);
    /* moments: null until they are asked for, then a list, or a text that says why not. asking: which of the small questions is open. said: what came of it */
    let moments = null, of = '', asking = '', said = '', install = null, drawn = '', word = '', stamped = 0;
    const redraw = () => { stamped++; Safe.show(); }, login = () => btn('ghost', 'Log in', () => { save(); location.assign('/door'); });
    const standalone = () => matchMedia('(display-mode: standalone)').matches;

    /* the verdict, one line that explains it, and the colour of the tag */
    function verdict() {
      const w = Safe.waiting(), todo = cap(listed([w.sheet ? 'your wants and settings' : '', w.lives ? many(w.lives, 'life', 'lives') : '', w.pics ? many(w.pics, 'picture', 'pictures') : ''].filter(Boolean)));
      if (how.is === 'out') return ['You’re logged out', 'Nothing new reaches your safe until you log in again. What you play is kept in this browser.', 'no'];
      if (how.is === 'full') return ['Your safe is full', 'Your latest moves are only in this browser. Delete a life you’re done with to make room.', 'no'];
      if (how.is === 'packed') return ['Your safe is full', 'Your moves still reach it, but ' + many(w.pics, 'picture is', 'pictures are') + ' only in this browser. Delete a life you’re done with to make room.', 'no'];
      if (how.is === 'away') return ['Your safe doesn’t answer', 'Play on. ' + (todo ? todo + ' ' + (w.all === 1 && !w.sheet ? 'waits' : 'wait') + ' here and will go up when it’s back.' : 'It has everything up to ' + (how.seen ? hour(how.seen) : 'your last visit') + '.'), 'idle'];
      if (!how.is) return ['Looking in your safe', 'What you played on your other devices comes first.', 'idle'];
      return todo ? ['On its way to your safe', todo + ' still to go.', ''] : ['Everything is in your safe', 'Last checked at ' + hour(how.seen) + '.', ''];
    }
    const spare = () => (how.spare ? many(how.spare, 'more life is', 'more lives are') + ' in your safe. This browser keeps ' + (LIFE_CAP + 1) + ' at most, so ' + (how.spare === 1 ? 'it waits' : 'they wait') + ' there until you delete one here.' : '');

    function onTitle() {
      let n = $('safeTitle'); if (!n) { n = el('div', 'safeline'); n.id = 'safeTitle'; n.setAttribute('role', 'status'); $('shelfTitle').before(n); }
      const v = verdict(), t = Safe.looking() ? 'Looking in your safe' : how.is === 'ok' ? spare() : v[0] + '. ' + v[1]; n.hidden = !t; n.textContent = '';
      n.append(el('p', Safe.looking() ? 'wait' : 'note', t)); if (!Safe.looking() && how.is === 'out') n.append(login());
    }

    /* ---------- under More ---------- */
    function underMore() {
      let box = $('safeBox'); if (!box) { box = el('section', 'safebox'); box.id = 'safeBox'; box.setAttribute('aria-label', 'Your safe'); $('saveNote').previousElementSibling.before(box); }
      if (of !== state.gid) { of = state.gid; moments = null; }
      const v = verdict(), now = v.concat(spare(), stamped, asking, said, moments, !!install).join('|'); if (now === drawn) return;
      const keep = focusKeep(), tag = el('div', 'keytag ' + v[2]); drawn = now; box.textContent = '';
      tag.append(el('b', '', v[0]), el('p', '', v[1])); tag.setAttribute('role', 'status'); if (how.is === 'out') tag.append(login());
      box.append(el('h3', '', 'Your safe'), tag); if (spare()) box.append(el('p', 'note', spare()));
      box.append(el('p', 'note', 'Your lives, their pictures, your wants and your settings are kept at this address, sealed. Only your passphrase opens them, on any device where you log in. Your Venice key stays in this browser.'));
      const past = btn('ghost', 'Earlier moments of this life', () => { if (moments) { moments = null; redraw(); } else look(); }); past.id = 'momentsBtn'; past.setAttribute('aria-expanded', String(!!moments));
      const row = el('div', 'actions gap'); row.append(past); box.append(row); if (moments) box.append(momentList());
      if (!standalone()) box.append(...home());
      box.append(el('h4', '', 'This login'), ...door()); keep();
    }
    async function look() {
      moments = 'Looking them up'; redraw(); const gid = state.gid; let list;
      try { list = await Safe.moments(gid); } catch (e) { list = e.is === 'out' ? 'You’re logged out. Log in to see them.' : 'Your safe doesn’t answer. Try again in a moment.'; }
      if (of !== gid || !moments) return;
      /* the newest one is where you are now */
      moments = typeof list === 'string' ? list : list.slice(1); redraw();
    }
    function momentList() {
      if (typeof moments === 'string') return el('p', 'note', moments);
      const box = el('div', 'gap'); box.append(el('p', 'note top', moments.length ? 'The safe keeps the last 20 moments of a life, and one a day for a month. Opening one starts a second life from there. This one stays.' : 'None yet. The safe keeps one each time you play on.'));
      if (!moments.length) return box;
      const ul = el('ul', 'moments');
      moments.forEach((m) => {
        const li = el('li'), words = el('div'), when = cap(playedOn(m.at)) + ' at ' + hour(m.at), last = el('p', 'last', m.last); last.dir = 'auto';
        const open = btn('ghost', 'Open', async () => { open.disabled = true; open.textContent = 'Opening'; let wrong; try { wrong = await Safe.goBack(of, m.n); } catch (e) { wrong = 'Your safe doesn’t answer. Try again in a moment.'; } if (wrong) { moments = wrong; redraw(); } else moments = null; });
        open.setAttribute('aria-label', 'Open the moment from ' + when); words.append(el('b', '', when)); if (m.spot) words.append(el('p', '', 'Scene ' + Math.max(1, m.scene) + ' at ' + inText(m.spot) + '.')); if (m.last) words.append(last);
        li.append(words, open); ul.append(li);
      });
      box.append(ul); return box;
    }
    function home() {
      const out = [el('h4', '', 'On your home screen')];
      if (!install) return out.concat(el('p', 'note top', 'Tap the three dots in Chrome, then Add to Home screen. The game then opens like an app, even without a connection.'));
      const b = btn('ghost', 'Add to home screen', async () => { const ask = install; install = null; await ask.prompt(); redraw(); }), row = el('div', 'actions'); row.append(b);
      return out.concat(el('p', 'note top', 'The game then opens like an app, even without a connection.'), row);
    }
    /* the way out, and what stays behind */
    function door() {
      const row = el('div', 'actions'), out = [row];
      const go = (empty) => async () => {
        asking = 'wait'; said = ''; redraw(); $('play').inert = true;
        try { await Safe.leave(empty); } catch (e) { said = e.is === 'unsent' ? 'Something here isn’t in your safe yet, so nothing was removed and you’re still logged in.' : 'Your safe doesn’t answer, so nothing has changed. Try again when it’s back.'; asking = ''; $('play').inert = false; redraw(); }
      };
      if (asking === 'wait') return [el('p', 'wait', 'Locking up')];
      if (asking === 'out') {
        out.unshift(el('p', '', 'What’s in this browser can stay for the next time you log in. On a device that isn’t yours, remove it. Your lives are in your safe. The Venice key you’d paste again.'));
        row.append(btn('ghost', 'Log out, keep it here', go(false)), btn('ghost danger', 'Log out and remove it', go(true)), btn('ghost quiet', 'Stay logged in', () => { asking = ''; redraw(); }));
      } else {
        row.append(btn('ghost', 'Log out', () => { asking = 'out'; said = ''; redraw(); }), btn('ghost', 'Log out my other devices', async () => {
          try { const n = await Safe.others(); said = n ? many(n, 'other device is', 'other devices are') + ' logged out. What was already on ' + (n === 1 ? 'it' : 'them') + ' stays there, but nothing new arrives.' : 'No other device is logged in.'; }
          catch (e) { said = 'Your safe doesn’t answer. Try again in a moment.'; } redraw();
        }));
      }
      if (said) { const n = el('p', 'note', said); n.setAttribute('role', 'status'); out.push(n); }
      return out;
    }

    /* ---------- in the story ---------- */
    const late = () => how.is === 'away' && how.since && Date.now() - how.since > LATE;
    const wordNow = () => (state.scene ? '' : /^(out|full|packed)$/.test(how.is) ? how.is : late() ? 'late' : '');
    function aside() {
      word = wordNow(); if (!word) return null;
      const box = el('div', 'safeline'); box.setAttribute('role', 'status');
      box.append(el('p', 'note', word === 'out' ? 'You’re logged out, so your moves stay in this browser for now.' : word === 'full' ? 'Your safe is full, so your latest moves are only in this browser. Under More, delete a life you’re done with.'
        : word === 'packed' ? 'Your safe is full. Your moves still reach it, but new pictures stay in this browser. Under More, delete a life you’re done with.' : 'Your safe hasn’t answered since ' + hour(how.since) + '. Play on, your moves go up when it’s back.'));
      if (word === 'out') box.append(login());
      return box;
    }

    /* the texts that say where things are kept are true for the file. Here there is more to say */
    $('staysHere').textContent = 'The key stays in this browser. Your lives, wants and pictures are in your safe too, sealed.';
    $('staysWants').textContent = 'stays in this browser and, sealed, in your safe,'; $('wipeWhere').textContent = ', here, in your safe and on your other devices';
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; Safe.show(); });
    window.addEventListener('appinstalled', () => { install = null; redraw(); });

    function show() {
      if (state.phase === 'title') { onTitle(); return; }
      if (state.phase !== 'play' || !state.pc) return;
      underMore(); if (wordNow() === word || busy || editing) return;
      /* whoever is reading at the end of the story still is, one line further down */
      const end = logEl.scrollHeight - logEl.clientHeight - logEl.scrollTop < 8; renderTools(); if (end) logEl.scrollTop = logEl.scrollHeight;
    }
    return { show: show, aside: aside };
  })());
