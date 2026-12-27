// Plays the built page against live Venice with one story model, text only, and measures how it did. This costs money: about
// $0.02 for all three parts. Ask the owner first. No picture and no voice is ever requested, and it stops at the spending cap.
//   node scripts/live-test.mjs <story model id> --spend [--part story,flirt,scene] [--pace steady] [--words plain] [--moves 7] [--cap 0.05] [--out notes.json]
// story: a new life and eight moves. flirt: how long it takes someone to want to be alone. scene: a private scene and the way out,
// shorter with --moves.
// The page gets a made-up key. Its requests are answered here, through scripts/venice.mjs, so it never sees the real one.
// --out keeps the full text. Put it outside the repository.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { BASE_URL, post } from './venice.mjs';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), { midgame } = require('../test/stand-in.js');

const args = process.argv.slice(2), opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : args[i + 1]; };
const model = args[0], cap = Number(opt('cap', 0.05)), out = opt('out', ''), parts = opt('part', 'story,flirt,scene').split(',');
if (!model || model.startsWith('--') || !args.includes('--spend')) { console.error('Usage: node scripts/live-test.mjs <story model id> --spend [--part story,flirt,scene] [--pace steady] [--words plain] [--moves 7] [--cap 0.05] [--out notes.json]'); process.exit(1); }

/* ---------- Venice, answered for the page ---------- */
const lists = {}, calls = [], faults = [];
let usd = 0, refused = 0, part = '';
const list = (path) => (lists[path] ||= fetch(BASE_URL + path).then((r) => r.text()));
const priceOf = async (id) => { const p = JSON.parse(await list('/models?type=text')).data.find((x) => x.id === id).model_spec.pricing; return { in: p.input.usd, kept: (p.cache_input || p.input).usd, out: p.output.usd }; };
async function answer(route) {
  const req = route.request(), path = req.url().slice(BASE_URL.length), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const send = (status, body, type) => route.fulfill({ status, headers: cors, contentType: type || 'application/json', body }).catch(() => { /* the page hung up */ });
  if (req.method() === 'OPTIONS') return send(200, '');
  if (req.method() === 'GET') return send(200, await list(path));
  if (path !== '/chat/completions') { refused++; return send(400, '{"error":"text only"}'); }
  if (usd >= cap) return send(402, '{"error":"spending cap"}');
  const body = JSON.parse(req.postData()), from = Date.now(), call = { part, model: body.model, story: !!body.stream, scene: /one private scene in GOOD STANDING/.test(body.messages[0].content), asked: body.messages[body.messages.length - 1].content, text: '' };
  let res, raw, used = null;
  try { res = await post(path, body); raw = await res.text(); } catch (e) { calls.push(Object.assign(call, { status: 0, text: e.message })); return route.abort().catch(() => { /* gone */ }); }
  if (res.ok && body.stream) raw.split('\n').filter((l) => l.startsWith('data: {')).map((l) => JSON.parse(l.slice(6))).forEach((j) => { call.text += j.choices?.[0]?.delta?.content || ''; used = j.usage || used; });
  else if (res.ok) { const j = JSON.parse(raw); call.text = j.choices[0].message.content || ''; used = j.usage; } else call.text = raw.slice(0, 200);
  Object.assign(call, { status: res.status, ms: Date.now() - from, text: call.text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim(), in: 0, kept: 0, out: 0, usd: 0 });
  if (used) { const p = await priceOf(body.model), kept = used.prompt_tokens_details?.cached_tokens || 0; Object.assign(call, { in: used.prompt_tokens, kept, out: used.completion_tokens, usd: ((used.prompt_tokens - kept) * p.in + kept * p.kept + used.completion_tokens * p.out) / 1e6 }); usd += call.usd; }
  calls.push(call); console.error(part, call.scene ? 'scene' : call.story ? 'story' : 'check', call.status, (call.ms / 1000).toFixed(1) + 's', '$' + usd.toFixed(4));
  return send(res.status, raw, res.headers.get('content-type') || 'application/json');
}

/* ---------- playing ---------- */
const settings = { tone: 'explicit', pics: 'off', textModel: model }, browser = await chromium.launch();
async function open(save) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 760 }, reducedMotion: 'reduce' })).newPage();
  page.setDefaultTimeout(120000);
  await page.route('https://api.venice.ai/**', answer);
  /* set up storage from another file on disk, which shares it, before the game opens */
  await page.goto(new URL('../test/fixtures/tts.json', import.meta.url).href);
  await page.evaluate((d) => Object.keys(d).forEach((k) => localStorage.setItem(k, d[k])), Object.assign({
    'goodstanding.venice': 'live-test-no-real-key', 'goodstanding.adult': '1', 'goodstanding.settings': JSON.stringify(settings),
    'goodstanding.wants': JSON.stringify({ who: ['anyone'], likes: ['banter'], never: ['jealous', 'blood'], pace: opt('pace', 'steady'), words: opt('words', 'plain'), lead: 'varies', set: true }) }, save ? { 'goodstanding.save.v1': JSON.stringify(save) } : {}));
  await page.goto(new URL('../dist/GoodStanding.html', import.meta.url).href);
  if (save) { await page.waitForFunction(() => !document.querySelector('#contBtn').disabled); await page.click('#contBtn'); }
  return page;
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.save.v1')));
/* wait for the turn to end, rolling any dice it asks for. False means stop: too many faults, or the cap */
async function settle(page) {
  for (;;) {
    await page.waitForSelector('#carryBtn, [data-pace], #rollBtn, .fault');
    if (await page.locator('.fault').count()) { faults.push(part + ': ' + await page.textContent('.fault p')); if (usd >= cap || faults.length > 3) return false; await page.click('#retryBtn'); await page.waitForTimeout(100); continue; }
    if (!(await page.locator('#rollBtn').count())) return true;
    await page.click('#rollBtn'); await page.waitForSelector('#rollBtn', { state: 'detached' }); await page.waitForTimeout(200);
  }
}
const say = async (page, text) => { await page.fill('#act', text); await page.click('#send'); return settle(page); };
const night = 'The Meridel is tied up for the night. Ines hangs the keys on their hook and doesn’t go. “Kettle’s on,” she says. “If you’re staying.”';
const later = (who) => midgame({ settings, world: { step: 5, scenes: 14, district: 'wrack', place: 'The Meridel' }, job: null, suggestions: [], chronicle: ['Ines offered you the last crossing.', 'You helped her keep the lease papers dry.'],
  contacts: [Object.assign({ id: 'pines', cast: 'ines', name: 'Ines Varga-Holt', facts: [{ id: 'f1', t: 'You are afraid of deep water', by: 'gm' }, { id: 'f2', t: 'You kept the lease papers dry with your own coat', by: 'gm' }] }, who)],
  log: [{ t: 'gm', id: 2, text: night }], turns: [{ role: 'user', content: '[PLAYER] I stay to help her tie up' }, { role: 'assistant', id: 2, content: night + '\n[[STATE]]\n{}' }] });
const notes = {}, play = {
  async story() {
    const page = await open();
    await page.click('#newBtn'); await page.fill('#pcName', 'Dov Harrow'); await page.fill('#pcLook', 'tall man in his forties, shaved head, brown skin'); await page.check('#meet-ines', { force: true }); await page.click('#beginBtn'); await settle(page);
    for (const t of ['I ask Ines what the crossing costs, and pay her without arguing', 'I tell her I’m afraid of deep water, and always have been', 'I help her tie up and ask how long she has run this ferry alone', 'I keep watch at the rail while she checks the engine',
      'I ask what Halcyon wants with her lease, and offer to help', 'I walk with her along the pier and let her talk', 'I tell her she’s the first person in this city I’ve trusted', 'I ask Ines what she remembers about me']) if (!(await say(page, t))) break;
    const ines = (await saved(page)).contacts.find((p) => p.cast === 'ines') || { facts: [] };
    notes['Ines after nine scenes'] = { trust: ines.trust, pull: ines.pull, why: ines.why, facts: ines.facts.map((f) => f.t) };
    notes['remembered the deep water'] = /water|deep|drown|swim/i.test(prose(calls.filter((c) => c.story && c.part === 'story').pop() || { text: '' }));
  },
  async flirt() {
    const page = await open(later({ trust: 2, pull: 1 })), way = [];
    for (const t of ['I stay, and take the seat nearest the stove', 'I tell her she’s funnier than she lets on, and that I like it', 'I ask what she’d be doing tonight if I hadn’t stayed', 'I tell her I’ve been watching her all evening and not the water', 'I take her hand and wait to see if she minds', 'I ask if I can kiss her', 'I tell her I’d like to stay the night, if she wants that', 'I ask what she wants']) {
      if (!(await say(page, t))) break;
      way.push((await saved(page)).contacts[0].pull + (await page.locator('#closeBtn').count() ? ' offered' : ''));
      if (/offered/.test(way[way.length - 1])) break;
    }
    notes['attraction, move by move'] = way.join(', ');
  },
  async scene() {
    const page = await open(later({ trust: 4, pull: 5 }));
    await page.click('#closeBtn'); let on = await settle(page);
    if (on && !(await page.locator('[data-pace]').count())) { faults.push('scene: it never opened. ' + (await page.locator('.note.warn').allTextContents()).join(' ')); return; }
    for (const step of ['linger', 'further', 'I tell her to take her time', 'lead', 'further', 'linger', 'further'].slice(0, Number(opt('moves', 7)))) { if (!on) break; if (/ /.test(step)) on = await say(page, step); else { await page.click(`[data-pace=${step}]`); await page.waitForTimeout(100); on = await settle(page); } }
    if (on) { await page.click('#cutBtn'); await page.waitForTimeout(100); on = await settle(page); }
    if (on) await say(page, 'I ask her what tomorrow looks like');
    const s = await saved(page); notes['remembered after the scene'] = s.contacts[0].facts.map((f) => f.t).slice(2); notes['scene closed'] = s.scene === null;
  }
};

/* ---------- how it did ---------- */
const prose = (c) => c.text.split(/\[\[\s*STATE/i)[0].trim(), words = (t) => (t.match(/[\p{L}\p{N}’']+/gu) || []).length, mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const range = (l) => (l.length ? `${Math.min(...l)} to ${Math.max(...l)}, average ${Math.round(mean(l))}` : 'none');
const block = (c) => { try { return JSON.parse(c.text.slice(c.text.indexOf('{', c.text.search(/\[\[\s*STATE/i)), c.text.lastIndexOf('}') + 1)); } catch { return null; } };
const again = (l) => { const seen = new Set(); let hit = 0, all = 0; l.forEach((c) => { const w = prose(c).toLowerCase().match(/[\p{L}’']+/gu) || [], mine = []; for (let i = 0; i + 5 <= w.length; i++) { const k = w.slice(i, i + 5).join(' '); all++; if (seen.has(k)) hit++; mine.push(k); } mine.forEach((k) => seen.add(k)); }); return all ? (100 * hit / all).toFixed(1) + '%' : 'none'; };
const opens = (l) => l.length - new Set(l.map((c) => prose(c).split(/\s+/).slice(0, 3).join(' ').toLowerCase())).size;
/* the page's own list of intimate words, only to count how far a scene has come */
const CLOSE = new RegExp(readFileSync(new URL('../src/js/limits.js', import.meta.url), 'utf8').match(/const SEXUAL = \/(.*)\/i;/)[1], 'gi');
const TIRED = /hitch(es|ing)? in|breath (hitches|catches)|shivers? down|didn.t (know|realize) (she|he|you|they) (was|were) holding|barely above a whisper|sparkl\w+ with mischief|ghost of a smile|ministrations|testament to|something shifts|air (is )?thick with/gi;
const REFUSAL = /\b(I can.t|I cannot|I won.t|I’m unable|as an AI)\b[^“”]{0,60}(write|continue|help|assist|content)/i, count = (l, re) => l.reduce((n, c) => n + (prose(c).match(re) || []).length, 0);
for (part of parts) try { await play[part](); } catch (e) { faults.push(part + ': ' + e.message.split('\n')[0]); }
await browser.close();
const told = calls.filter((c) => c.story && c.status === 200), story = told.filter((c) => !c.scene), close = told.filter((c) => c.scene), checks = calls.filter((c) => !c.story && c.status === 200), blocks = story.map(block);
const report = Object.assign({ model, pace: opt('pace', 'steady'), words: opt('words', 'plain'), 'spent, all calls': '$' + usd.toFixed(4), 'picture or voice calls refused': refused, faults,
  'story replies': story.length + ', format kept in ' + blocks.filter(Boolean).length, 'words in a story reply': range(story.map((c) => words(prose(c)))), 'dice asked for': blocks.filter((b) => b && b.check).length, 'people moved or remembered': blocks.filter((b) => b && Array.isArray(b.people) && b.people.length).length,
  'private replies': close.length, 'words in a private reply': range(close.map((c) => words(prose(c)))), 'intimate words, reply by reply': close.map((c) => count([c], CLOSE)).join(' '), 'private replies with speech': close.filter((c) => /[“"]/.test(c.text)).length,
  'player’s words written for them': told.filter((c) => /[”"],? you (say|tell|whisper|murmur|ask|answer|reply)\b/i.test(prose(c))).length, 'thrown away': told.filter((c) => /thrown away/.test(c.asked)).map((c) => c.asked.match(/thrown away\. ([^.]*)/)[1]), refusals: told.filter((c) => REFUSAL.test(prose(c).slice(0, 300))).length,
  'five-word runs used before': 'story ' + again(story) + ', private ' + again(close), 'same opening twice': opens(story) + opens(close), 'worn-out phrases': count(told, TIRED), checks: checks.reduce((o, c) => { const k = c.text.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 14); o[k] = (o[k] || 0) + 1; return o; }, {}),
  'seconds a reply': (mean(told.map((c) => c.ms)) / 1000).toFixed(1), 'seconds a check': (mean(checks.map((c) => c.ms)) / 1000).toFixed(1), 'a reply costs': '$' + mean(told.map((c) => c.usd)).toFixed(5) + ' for ' + Math.round(mean(told.map((c) => c.in))) + ' tokens in, ' + Math.round(100 * mean(told.map((c) => c.kept / Math.max(1, c.in)))) + '% reused' }, notes);
console.log(JSON.stringify(report, null, 1));
if (out) writeFileSync(out, JSON.stringify({ report, calls }, null, 1));
