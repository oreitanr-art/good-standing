  /* ---------- helpers ---------- */
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const isNum = (n) => typeof n === 'number' && isFinite(n);
  const num = (v) => (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v)) ? Number(v) : v);
  /* a whole number between two others, or `d` when there is no number at all */
  const within = (v, a, b, d) => { const n = num(v); return isNum(n) ? clamp(Math.round(n), a, b) : d; };
  const low = (v) => String(v == null ? '' : v).toLowerCase().trim();
  const str = (s, max) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  /* the last n texts of a list, none of them longer than max */
  const texts = (v, n, max) => (Array.isArray(v) ? v : []).map((x) => str(x, max)).filter(Boolean).slice(-n);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const sign = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '±0');
  /* "skin, eyes and bust" */
  const listed = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
  const signA = (n) => (n >= 0 ? '+' + n : String(n));
  const d6 = () => {
    try { const a = new Uint8Array(1); do { crypto.getRandomValues(a); } while (a[0] >= 252); return (a[0] % 6) + 1; }
    catch (e) { return 1 + Math.floor(Math.random() * 6); }
  };
  const thumbs = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  /* An app that shows this page in a viewer of its own can block forms, and then a submit button does nothing at all. So nothing here is a
     form: its button is an ordinary one, and this lets Enter in a one-line box press it. On a phone Enter only puts the keyboard away */
  const onEnter = (box, act) => box.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input.in')) return;
    e.preventDefault(); if (thumbs()) e.target.blur(); else act();
  });
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fill = (host, items, make, emptyText) => {
    host.textContent = '';
    if (!items.length && emptyText) { host.append(el(host.tagName === 'UL' || host.tagName === 'OL' ? 'li' : 'p', 'empty', emptyText)); return; }
    items.forEach((it, i) => host.append(make(it, i)));
  };

