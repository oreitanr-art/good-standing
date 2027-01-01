// A stand-in for Venice, and what every browser test needs. No key, no network, no cost.
// Each test plays the built page in its own phone-sized browser. Screenshots go to test/output/.
const path = require('path'), fs = require('fs'), zlib = require('zlib'), crypto = require('crypto');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const PAGE = pathToFileURL(path.join(ROOT, 'dist', 'GoodStanding.html')).href, OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });
const KEY = 'vk-test-123456';
const J = (o) => JSON.stringify(o);
const fixture = (name) => fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
const TRAITS = { text: { most_uncensored: 'venice-uncensored-1-2', default: 'deepseek-v4-1-flash-1017-uncensored' }, image: { most_uncensored: 'lustify-v8', default: 'z-image-turbo', fastest: 'z-image-turbo', highest_quality: 'qwen-image' } };
// a reply in the shape the game master uses
const gm = (text, extra) => text + '\n[[STATE]]\n' + J(Object.assign({ check: null, suggestions: ['Wait', 'Look around', 'Leave'], state: {}, people: [], private: '', chronicle: 'Something happened.' }, extra));

// a one-colour PNG, or grain if no colour is given
const png = (w, h, rgb) => {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const row = () => Buffer.concat([Buffer.from([0]), rgb ? Buffer.concat(Array(w).fill(Buffer.from(rgb))) : crypto.randomBytes(w * 3)]);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rgb ? Array(h).fill(row()) : Array.from({ length: h }, row)))), chunk('IEND', Buffer.alloc(0))]);
};
const pngOf = (b) => {
  let w = 320, h = 180;
  if (b.width) { w = Math.round(b.width / 4); h = Math.round(b.height / 4); }
  else if (b.aspect_ratio) { const p = b.aspect_ratio.split(':').map(Number); w = 240; h = Math.round(240 * p[1] / p[0]); }
  return png(w, h, [20 + ((b.model || b.modelId).length * 7) % 120, 90, 110]);
};

// A save in the middle of a game, ready to change: the first weekend at Marchbanks House, by day, with two scenes to go before evening
const midgame = (extra) => Object.assign({
  v: 2, game: 'good-standing', phase: 'play', adult: true, settings: { tone: 'explicit', pics: 'off' }, seq: 2, gid: 'gtest',
  pc: { name: 'Dov Harrow', look: 'tall man', picLook: 'tall man in his forties, shaved head, brown skin', wear: 'a worn coat', origin: 'transfer', calling: 'daredevil', stats: { nerve: 4, charm: 1, wits: 0, hustle: 0, heart: 1 }, energy: 6, energyMax: 6, rumour: 1, scrutiny: 0, cash: 80, gear: ['Climbing rope'], conditions: [], portrait: 0 },
  world: { scenes: 6, place: 'common', spot: 'The common room' }, job: { title: 'The wrong box', objective: 'Get every prop back before Amber’s inventory' }, jobsDone: [], chronicle: ['Maya asked for help with the burst box.'],
  contacts: [{ name: 'Maya Serrano', cast: 'maya', trust: 3, pull: 4 }],
  log: [{ t: 'you', text: 'I hand her the envelope back.' }, { t: 'gm', id: 2, text: 'Maya turns the envelope over once. “You didn’t look,” she says.' }],
  turns: [{ role: 'user', content: '[PLAYER] I hand her the envelope back.' }, { role: 'assistant', content: 'Maya turns the envelope over once. “You didn’t look,” she says.\n[[STATE]]\n{}', id: 2 }],
  pending: null, suggestions: ['Follow her', 'Wait', 'Leave'], events: [], flags: {}, secret: 'sofia', lastRequest: null
}, extra);

/* o.reply(last, body): what the game master answers, as text, { text, chunk } or { status } for an error. o.judge(kind, text): one word from a check,
   where kind is 'picture', 'story' or 'person'. o.like(body): the status for a picture drawn from portraits, 200 unless it says, or the picture itself.
   o.tale(last): the summary of the older part of the record. o.answer(last, sys): what somebody says to a dare, as the text Venice sends, or { status }.
   o.allowed: console errors the test means to cause */
async function start(o = {}) {
  /* GOODSTANDING_BROWSER: a channel such as chrome, or a path. Without it, Playwright's own browser, or the one a Claude Code cloud container has */
  const named = process.env.GOODSTANDING_BROWSER || '', shell = '/opt/pw-browsers/chromium_headless_shell';
  const found = named.includes('/') ? named : !named && !fs.existsSync(chromium.executablePath()) && fs.existsSync(shell) ? shell : undefined;
  /* The way out leads nowhere. What the stand-in answers never needs it, and a request it should miss fails, instead of reaching the real
     Venice. In a cloud container that would be a paid call, made with the owner's key */
  const shut = ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=localhost;127.0.0.1'];
  const browser = await chromium.launch(Object.assign({ args: shut }, found ? { executablePath: found } : { channel: named || undefined }));
  const got = { chats: [], images: [], likes: [], screens: [], reads: [], vets: [], translations: [], tales: [], answers: [], speeches: [], other: [], errors: [], asks: [] };
  let fails = 0;
  const ok = (name, cond, detail) => { if (!cond) { fails++; process.exitCode = 1; } console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && detail !== undefined ? '\n     ' + (typeof detail === 'string' ? detail : J(detail)) : '')); };
  const judge = async (kind, text) => (o.judge && await o.judge(kind, text)) || 'CLEAR';

  const handle = async (route) => {
    const req = route.request(), url = req.url(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' };
    const send = (status, body, type = 'application/json', more = {}) => route.fulfill({ status, headers: Object.assign({}, more, cors), contentType: type, body: Buffer.isBuffer(body) || typeof body === 'string' ? body : J(body) }).catch(() => { /* the page hung up */ });
    if (req.method() === 'OPTIONS') return send(200, '');
    if (url.includes('/models/traits')) return send(200, { data: Object.assign({}, url.includes('type=image') ? TRAITS.image : TRAITS.text, url.includes('type=image') ? null : o.traits) });
    if (url.includes('/models')) return send(200, fixture(url.includes('type=image') ? 'image.json' : url.includes('type=inpaint') ? 'inpaint.json' : url.includes('type=tts') ? 'tts.json' : 'text.json'));
    if (req.headers()['authorization'] !== 'Bearer ' + KEY) return send(401, { error: 'Authentication failed' });
    const body = JSON.parse(req.postData() || '{}');
    if (url.includes('/chat/completions')) {
      const last = body.messages[body.messages.length - 1].content;
      if (!body.stream) {
        const sys = body.messages[0].content;
        let word = 'OK';
        got.asks.push(body);
        if (/screen image descriptions/.test(sys)) { got.screens.push(last); word = await judge('picture', last); }
        else if (/You read passages/.test(sys)) { got.reads.push(last); word = await judge('story', last); }
        else if (/You check characters/.test(sys)) { got.vets.push(last); word = await judge('person', last); }
        else if (/You answer for one person/.test(sys)) { got.answers.push(body); word = o.answer ? await o.answer(last, sys) : J({ agrees: true, says: 'Go on, then.' }); if (word && word.status) return send(word.status, { error: 'Not this one' }); }
        else if (/running summary/.test(sys)) { got.tales.push(last); word = (o.tale && await o.tale(last)) || 'You carried Maya Serrano’s props back up the main stairs. She has not said what she thinks of you yet.'; }
        else if (/translate/i.test(sys)) { got.translations.push(last); word = 'A woman reads a map by lamplight in a cable car. Photorealistic, cinematic lighting'; }
        return send(200, { choices: [{ message: { content: word } }], usage: { prompt_tokens: 120, completion_tokens: 2 } });
      }
      got.chats.push(body);
      const r = await o.reply(last, body); if (r && r.status) return send(r.status, { error: 'Not this one' });
      const text = '<think>planning the scene</think>' + (typeof r === 'string' ? r : r.text), size = r.chunk || 37;
      let sse = '';
      for (let i = 0; i < text.length; i += size) sse += 'data: ' + J({ choices: [{ delta: { content: text.slice(i, i + size) } }] }) + '\n\n';
      return send(200, sse + 'data: ' + J({ choices: [], usage: { prompt_tokens: 2000, completion_tokens: 300 } }) + '\n\ndata: [DONE]\n\n', 'text/event-stream');
    }
    if (url.includes('/image/generate')) {
      got.images.push(body);
      if (body.model === 'seedream-v5-5' && /lighthouse/i.test(body.prompt)) return send(422, { error: 'Content policy' });
      const blurred = /seen through a veil/i.test(body.prompt);
      return send(200, pngOf(body), 'image/png', { 'x-venice-is-blurred': String(blurred), 'x-venice-is-content-violation': 'false' });
    }
    if (url.includes('/image/multi-edit')) {
      got.likes.push(body);
      const st = (o.like && o.like(body)) || 200, whole = Buffer.isBuffer(st);
      return whole || st === 200 ? send(200, whole ? st : pngOf(body), 'image/png', { 'x-venice-is-blurred': 'false', 'x-venice-is-content-violation': 'false' }) : send(st, { error: 'Not this one' });
    }
    if (url.includes('/audio/speech')) { got.speeches.push(body); return send(200, fs.readFileSync(path.join(ROOT, 'src/assets/sound/stamp.mp3')), 'audio/mpeg'); }
    return send(404, {});
  };

  /* q.save, q.settings, q.wants: what the browser already holds. q.blank: not even a key. q.page: another page than the ordinary
     build. q.at: the address of a server of our own, instead of the file. q.motion: let things move. q.mouse: a computer, not a phone. q.agent: how the browser names itself.
     q.forgets: it refuses to keep anything. q.beside: what open() returned before, for a second window of that same browser.
     q.slow: story replies arrive only as the test feeds them, through window.__feed and window.__end */
  async function open(q = {}) {
    if (q.beside) q = Object.assign({ at: q.beside.at }, q);
    const ctx = q.beside ? q.beside.ctx : await browser.newContext({ userAgent: q.agent, viewport: q.viewport || { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: !q.mouse, isMobile: !q.mouse, acceptDownloads: true, reducedMotion: q.motion ? 'no-preference' : 'reduce' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    page.on('console', (m) => { if (m.type() === 'error') got.errors.push(m.text()); });
    page.on('pageerror', (e) => got.errors.push('PAGEERROR ' + e.message));
    page.on('request', (r) => { const u = r.url(); if (!/^(file|blob|data):/.test(u) && !u.startsWith('https://api.venice.ai/') && !(q.at && u.startsWith(q.at + '/'))) got.other.push(u); });
    await page.route('https://api.venice.ai/**', handle);
    const held = q.blank ? {} : { 'goodstanding.venice': KEY, 'goodstanding.adult': '1' };
    if (q.save) held['goodstanding.save.v2'] = J(q.save);
    if (q.settings || q.save) held['goodstanding.settings'] = J(Object.assign({}, q.save && q.save.settings, q.settings));
    if (q.wants) held['goodstanding.wants'] = J(q.wants);
    /* Put it there from another file on disk, which shares this storage. An init script must never touch storage: on a reload it runs
       before the page has taken over, and Chromium may then give that page an empty storage */
    if (!q.beside) {
      await page.goto(q.at ? q.at + '/health' : pathToFileURL(path.join(__dirname, 'fixtures', 'tts.json')).href);
      await page.evaluate((d) => Object.keys(d).forEach((k) => localStorage.setItem(k, d[k])), held);
    }
    await page.addInitScript(() => {
      /* everything the story ever showed, even for a moment */
      window.__seen = '';
      new MutationObserver(() => { const v = document.getElementById('view-story'); if (v && !v.hidden) window.__seen += '\n' + v.textContent; }).observe(document, { childList: true, subtree: true, characterData: true });
      /* how many sound engines the page has started */
      window.__engines = [];
      const Real = window.AudioContext;
      window.AudioContext = class extends Real { constructor(...a) { super(...a); window.__engines.push(this); } };
    });
    if (q.forgets) await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    if (q.slow) await page.addInitScript(() => {
      const real = window.fetch;
      window.fetch = (url, opts) => {
        const body = opts && opts.body ? JSON.parse(opts.body) : {};
        if (!body.stream || window.__fast) return real(url, opts);
        let c; const s = new ReadableStream({ start(x) { c = x; } }), enc = new TextEncoder();
        window.__feed = (t) => c.enqueue(enc.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: t } }] }) + '\n\n'));
        window.__end = () => { c.enqueue(enc.encode('data: [DONE]\n\n')); c.close(); };
        window.__cut = 0; window.__asked = body;
        opts.signal.addEventListener('abort', () => { window.__cut = 1; try { c.error(new DOMException('Aborted', 'AbortError')); } catch (e) { /* already closed */ } });
        return Promise.resolve(new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } }));
      };
    });
    await page.goto(q.page || (q.at ? q.at + '/' : PAGE)); await page.waitForFunction(() => document.fonts.status === 'loaded');
    const t = {
      page, ctx, at: q.at,
      saved: () => page.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.save.v2'))),
      seen: () => page.evaluate(() => window.__seen),
      story: () => page.textContent('#view-story'),
      overflow: () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
      /* the turn is over and the player can act */
      ready: () => page.waitForSelector('#carryBtn, [data-pace]'),
      /* the stand-in answers again after a test has cut the page off from it */
      back: () => page.route('https://api.venice.ai/**', handle),
      resume: async () => { await page.waitForFunction(() => !document.querySelector('#contBtn').disabled); await page.click('#contBtn'); await t.ready(); },
      send: async (text) => { await page.fill('#act', text); await page.click('#send'); },
      say: async (text) => { await t.send(text); await t.ready(); },
      tab: (name) => page.click('#tab-' + name),
      shot: (name) => page.screenshot({ path: path.join(OUT, name + '.png') }),
      last: () => { const m = got.chats[got.chats.length - 1].messages; return m[m.length - 1].content; },
      rules: () => got.chats[got.chats.length - 1].messages[0].content
    };
    return t;
  }

  async function finish() {
    ok('talked to nobody but Venice', got.other.length === 0, got.other);
    const bad = got.errors.filter((e) => !(o.allowed || []).some((r) => r.test(e)));
    ok('no errors in the page', bad.length === 0, bad);
    console.log('story calls ' + got.chats.length + ', checks ' + (got.reads.length + got.vets.length) + ', picture calls ' + (got.images.length + got.likes.length) + ', picture checks ' + got.screens.length + ', voice calls ' + got.speeches.length);
    console.log(fails ? 'FAILS: ' + fails : 'ALL PASS');
    await browser.close();
  }
  return Object.assign({ open, ok, finish, browser }, got);
}
const run = (f) => f().catch((e) => { console.error('TEST CRASH', e); process.exit(1); });

module.exports = { start, run, gm, midgame, png, pngOf, fixture, J, KEY, OUT };
