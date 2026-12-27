  /* ---------- the door ----------
     The first visit, and the login after it. The passphrase never leaves this page. Two keys are made from it here: one opens the door, and the
     server knows only its fingerprint. The other seals what goes into the safe. It stays in this browser, where no page can read it out. */
  const $ = (id) => document.getElementById(id), text = new TextEncoder(), ROUNDS = 600000;
  const b64 = (data) => btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  /* what a phone's keyboard does to it by itself doesn't count: capitals, extra spaces, a full stop at the end */
  const plain = (t) => t.normalize('NFKC').toLowerCase().replace(/[\s,.\-]+/g, ' ').trim();

  async function keysFrom(pass, mark, rounds) {
    const typed = await crypto.subtle.importKey('raw', text.encode(plain(pass)), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(mark), iterations: rounds }, typed, 256);
    const main = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveBits', 'deriveKey']);
    const use = (what) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: text.encode('good standing: ' + what) });
    return { login: b64(await crypto.subtle.deriveBits(use('login'), main, 256)), seal: await crypto.subtle.deriveKey(use('seal'), main, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
  }
  /* the sealing key waits in this browser's own database, together with the mark of the safe it belongs to. js/safe.js reads it */
  function withKeys(work) {
    return new Promise((ok, no) => {
      const rq = indexedDB.open('goodstanding.safe', 1);
      rq.onupgradeneeded = () => { rq.result.createObjectStore('keys'); };
      rq.onerror = () => no(rq.error);
      rq.onsuccess = () => {
        const db = rq.result, t = db.transaction('keys', 'readwrite'), r = work(t.objectStore('keys'));
        t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); };
      };
    });
  }
  const knock = async (what) => { const r = await fetch('/door', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(what) }); return { status: r.status, said: await r.json().catch(() => ({})) }; };

  let door = null, words = '', own = false, wait = 0;
  const show = (id) => { ['loading', 'first', 'again', 'login', 'stuck'].forEach((v) => { $(v).hidden = v !== id; }); const box = $(id).querySelector('input'); if (box && !matchMedia('(pointer: coarse)').matches) box.focus(); };
  function note(id, t, bad) { const n = $(id); n.textContent = t; n.className = bad ? 'note warn' : 'note'; n.hidden = !t; }
  function stuck(t) { $('stuckText').textContent = t; show('stuck'); }
  /* the next moment they are in, or never: the door swings open first when things may move */
  function goIn() {
    document.body.classList.add('open');
    setTimeout(() => location.replace('/'), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520);
  }
  /* none of the six comes twice. On a list to be copied by hand that would look like a mistake */
  function drawWords() {
    let six; do six = [...crypto.getRandomValues(new Uint16Array(6))].map((n) => WORDS[n % WORDS.length]); while (new Set(six).size < 6);
    words = six.join(' '); $('tag').textContent = ''; six.forEach((w) => { const li = document.createElement('li'); li.textContent = w; $('tag').append(li); });
  }

  /* the button says what is happening, and can't be pressed twice */
  async function working(btn, busy, work) {
    const was = btn.textContent; btn.disabled = true; btn.textContent = busy;
    try { return await work(); } finally { btn.textContent = was; btn.disabled = wait > Date.now(); }
  }
  /* too many wrong tries: it counts down, and says when to try again */
  function hold(btn, id, seconds) {
    wait = Date.now() + seconds * 1000; btn.disabled = true;
    const tick = () => {
      const left = Math.ceil((wait - Date.now()) / 1000); if (left <= 0) { btn.disabled = false; note(id, 'You can try again now.'); return; }
      note(id, 'Too many wrong tries. The door listens again in ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + '.', true); setTimeout(tick, 1000);
    };
    tick();
  }
  const triesLeft = (n) => (n === 1 ? 'One try left' : n + ' tries left') + ' before the door makes you wait.';
  /* what the server said when it wasn't yes */
  function refused(r, btn, id, wrong) {
    if (r.said.wait) hold(btn, id, r.said.wait);
    else if (r.status === 403) note(id, wrong + ' ' + triesLeft(r.said.left), true);
    else note(id, 'The server didn’t take that. Load this page again, then try once more.', true);
  }
  async function enter(btn, id, pass, mark, rounds, more, wrong) {
    if (wait > Date.now()) return;
    note(id, ''); await working(btn, 'One moment', async () => {
      let r, made;
      try { made = await keysFrom(pass, mark, rounds); r = await knock({ key: made.login, ...more }); }
      catch (e) { note(id, 'The server doesn’t answer. Check your connection, then try again.', true); return; }
      if (r.status !== 200) { refused(r, btn, id, wrong); return; }
      try { await withKeys((s) => s.put({ mark: mark, key: made.seal }, 'seal')); }
      catch (e) { note(id, 'This browser can’t keep the key to your safe. Open the address in an ordinary Chrome tab, not a private one.', true); return; }
      goIn();
    });
  }

  /* ---------- the first visit ---------- */
  function goodEnough() {
    if (!own) return words;
    const p = plain($('ownPass').value);
    if (p.length >= 16 && new Set(p).size >= 6) return p;
    note('firstNote', 'Make it at least 16 letters long. Four or more words that have nothing to do with each other work best.', true); $('ownPass').focus(); return '';
  }
  function written() {
    if (!$('code').value.trim()) { note('firstNote', 'Type the code from the server’s log first.', true); $('code').focus(); return; }
    if (!goodEnough()) return;
    note('firstNote', ''); note('againNote', ''); $('pass2').value = ''; show('again');
  }
  function moveIn() {
    const want = goodEnough(); if (!want) { show('first'); return; }
    if (plain($('pass2').value) !== want) { note('againNote', 'That isn’t the same. Compare it with what you wrote down, or look at it again.', true); return; }
    const mark = b64(crypto.getRandomValues(new Uint8Array(16)));
    enter($('moveIn'), 'againNote', want, mark, ROUNDS, { code: $('code').value, mark: mark, rounds: ROUNDS }, 'The code from the server’s log is wrong. Go back and check it.');
  }
  function ownWords(yes) { own = yes; $('tagBox').hidden = yes; $('ownBox').hidden = !yes; $('useOwn').textContent = yes ? 'Use six words after all' : 'Use my own'; $('others').hidden = yes; note('firstNote', ''); if (yes) $('ownPass').focus(); }

  /* ---------- the login ---------- */
  function login() {
    if (!plain($('pass').value)) { note('loginNote', 'Type your passphrase first.', true); $('pass').focus(); return; }
    enter($('goBtn'), 'loginNote', $('pass').value, door.mark, door.rounds, null, 'That isn’t it.');
  }

  async function look() {
    if (!window.crypto || !crypto.subtle) { stuck('This page only works over a secure connection. Open the address with https in front.'); return; }
    show('loading');
    try { const r = await fetch('/door.json', { cache: 'no-store' }); if (r.headers.get('X-Safe') !== '1') throw new Error('not ours'); door = await r.json(); }
    catch (e) { stuck('The server doesn’t answer. Check your connection, then try again.'); return; }
    if (door.new) { drawWords(); show('first'); return; }
    let kept = null; try { kept = await withKeys((s) => s.get('seal')); } catch (e) { /* asked for below */ }
    if (door.in && kept && kept.mark === door.mark) { location.replace('/'); return; }
    if (door.in) note('loginNote', 'This browser no longer has the key to your safe. Type the passphrase once more.');
    show('login');
  }

  const press = (id, act) => $(id).addEventListener('click', act);
  /* nothing here is a form, as in the game. Enter presses the button that belongs to the box */
  const enterIn = (id, act) => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); act(); } });
  press('written', written); press('others', drawWords); press('useOwn', () => ownWords(!own)); press('back', () => show('first')); press('moveIn', moveIn); press('goBtn', login); press('retry', look);
  enterIn('code', written); enterIn('ownPass', written); enterIn('pass2', moveIn); enterIn('pass', login);
  document.querySelectorAll('.peek').forEach((b) => b.addEventListener('click', () => { const box = $(b.dataset.for), on = box.type === 'password'; box.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', String(on)); }));
  look();
