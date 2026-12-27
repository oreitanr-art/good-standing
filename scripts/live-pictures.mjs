// Draws three people twice each on live Venice, from the built page, to see whether they stay the same people. This costs money:
// about $0.25 for all of it. Ask the owner first.
//   node scripts/live-pictures.mjs --spend --out folder [--only juno-desk,juno-quay] [--cap 0.3] [--format png]
// With --dry in place of --spend nothing is sent: it shows the text of each picture and what it would cost.
// The story is written here. Only the pictures, and the reading of their text before it is sent, are Venice's. Everyone is dressed
// and in an ordinary scene, safe mode is switched on for every picture whatever the page asks, and it stops at the spending cap.
// The page gets a made-up key. Its requests are answered here, through scripts/venice.mjs, so it never sees the real one.
// The folder has to be outside the repository. A portrait that is already in it is used again, not paid for again.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_URL, post } from './venice.mjs';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), { gm, midgame, pngOf } = require('../test/stand-in.js');

const args = process.argv.slice(2), opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : args[i + 1]; };
const out = opt('out', '') && resolve(opt('out', '')), cap = Number(opt('cap', 0.3)), only = opt('only', '').split(',').filter(Boolean), dry = args.includes('--dry');
const inside = out && !relative(fileURLToPath(new URL('..', import.meta.url)), out).startsWith('..');
if (args.includes('--spend') === dry || !out || inside) { console.error('Usage: node scripts/live-pictures.mjs --spend|--dry --out <a folder outside the repository> [--only juno-desk,juno-quay] [--cap 0.3] [--format png]'); process.exit(1); }
mkdirSync(out, { recursive: true });

/* what the game master would send: names, never looks */
const ME = 'the protagonist', JUNO = 'Juno Achterberg', ORIEL = 'Oriel Danso';
const SCENES = {
  'juno-desk': [[JUNO], 'wide', 'Juno sits behind a steel desk reading a file, chin on one hand, in a charcoal suit and an ivory high-necked blouse. A records office at night, tall cabinets behind her, one green desk lamp, rain on the window.'],
  'juno-quay': [[JUNO], 'tall', 'Juno stands on a wet quay under a black umbrella and looks back over her shoulder, seen from head to foot, in a long dark red coat and boots. Container cranes behind her, orange sodium light, heavy rain, reflections in the puddles.'],
  'oriel-pier': [[ORIEL], 'tall', 'Oriel walks along a market pier in the early morning, seen from head to foot, carrying a bag of oranges, in a yellow raincoat and black trousers. Fish stalls on both sides, flat grey daylight, gulls.'],
  'you-ferry': [[ME], 'tall', 'The protagonist leans on the rail of a night ferry, seen from head to foot, hands around a paper cup, in a green waxed jacket and jeans. Black water, the lit seawall behind, cold blue light, thin fog.'],
  'you-oriel': [[ME, ORIEL], 'wide', 'The protagonist and Oriel sit across from each other in a noodle bar, the protagonist talking, Oriel listening with folded arms. The protagonist wears a grey jumper, Oriel a black jacket. Steam, warm red lanterns, rain behind the glass.']
};
const wanted = (n) => !only.length || only.includes(n);

/* ---------- Venice, answered for the page ---------- */
const lists = {}, notes = [];
let usd = 0, checks = 0;
const list = (path) => (lists[path] ||= fetch(BASE_URL + path).then((r) => r.text()));
const specs = async (type) => JSON.parse(await list('/models?type=' + type)).data;
async function priceOf(body) {
  const p = (await specs(body.modelId ? 'inpaint' : 'image')).find((m) => m.id === (body.modelId || body.model)).model_spec.pricing;
  const each = p.resolutions ? p.resolutions[body.resolution || '1K'].usd : (p.inpaint || p.generation).usd, more = p.inputImages;
  return each + (more && body.images ? Math.max(0, body.images.length - (more.included || 0)) * more.additional.usd : 0);
}
async function answer(route, now) {
  const req = route.request(), path = req.url().slice(BASE_URL.length), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' };
  const send = (status, body, type, more) => route.fulfill({ status, headers: { ...more, ...cors }, contentType: type || 'application/json', body }).catch(() => { /* the page hung up */ });
  if (req.method() === 'OPTIONS') return send(200, '');
  if (req.method() === 'GET') return send(200, await list(path));
  const body = JSON.parse(req.postData());
  if (path === '/chat/completions' && body.stream) return send(200, 'data: ' + JSON.stringify({ choices: [{ delta: { content: now.reply } }] }) + '\n\ndata: [DONE]\n\n', 'text/event-stream');
  if (path === '/chat/completions' && dry) { now.verdict = 'not asked'; return send(200, JSON.stringify({ choices: [{ message: { content: 'CLEAR' } }] })); }
  if (path === '/chat/completions') {
    if (usd >= cap) return send(402, '{"error":"spending cap"}');
    const res = await post(path, body), raw = await res.text(), used = res.ok && JSON.parse(raw).usage, p = (await specs('text')).find((m) => m.id === body.model).model_spec.pricing;
    if (used) usd += (used.prompt_tokens * p.input.usd + used.completion_tokens * p.output.usd) / 1e6;
    checks++; if (res.ok) now.verdict = JSON.parse(raw).choices[0].message.content.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();
    return send(res.status, raw);
  }
  if (path !== '/image/generate' && path !== '/image/multi-edit') return send(400, '{"error":"pictures only"}');
  const file = join(out, now.name + '.webp'), note = { name: now.name, path, model: body.modelId || body.model, shape: body.aspect_ratio, portraits: (body.images || []).length, checked: now.verdict, prompt: body.prompt };
  if (now.name.endsWith('portrait') && existsSync(file)) { notes.push({ ...note, usd: 0, again: true }); return send(200, readFileSync(file), 'image/webp'); }
  /* kept for the portraits as well, whatever the tone: this test is for ordinary pictures only */
  body.safe_mode = true;
  if (body.output_format) body.output_format = opt('format', body.output_format);
  const cost = await priceOf(body);
  if (usd + cost > cap) { notes.push({ ...note, status: 'not sent: spending cap' }); return send(402, '{"error":"spending cap"}'); }
  usd += cost;
  if (dry) { notes.push({ ...note, status: 'dry', usd: cost }); return send(200, pngOf(body), 'image/png'); }
  const from = Date.now();
  let res, bytes;
  try { res = await post(path, body); bytes = Buffer.from(await res.arrayBuffer()); } catch (e) { notes.push({ ...note, status: e.message }); return route.abort().catch(() => { /* gone */ }); }
  const head = Object.fromEntries([...res.headers].filter(([k]) => /^x-venice-is-/.test(k))), type = res.headers.get('content-type') || '';
  if (res.ok) writeFileSync(join(out, now.name + '.' + (type.split('/')[1] || 'webp')), bytes); else usd -= cost;
  notes.push({ ...note, status: res.status, seconds: Math.round((Date.now() - from) / 1000), usd: res.ok ? Number(cost.toFixed(4)) : 0, bytes: bytes.length, type, ...head, ...(res.ok ? {} : { why: bytes.toString().slice(0, 200) }) });
  console.error(now.name, res.status, notes.at(-1).seconds + 's', note.model, 'spent so far $' + usd.toFixed(3));
  return send(res.status, bytes, type, head);
}

/* ---------- playing ---------- */
const settings = { tone: 'explicit', pics: 'all' }, browser = await chromium.launch(), faults = [];
async function open(now, save) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })).newPage();
  page.setDefaultTimeout(100000);
  await page.route('https://api.venice.ai/**', (r) => answer(r, now));
  /* set up storage from another file on disk, which shares it, before the game opens */
  await page.goto(new URL('../test/fixtures/tts.json', import.meta.url).href);
  await page.evaluate((d) => Object.keys(d).forEach((k) => localStorage.setItem(k, d[k])), Object.assign({ 'goodstanding.venice': 'live-test-no-real-key', 'goodstanding.adult': '1', 'goodstanding.settings': JSON.stringify(settings) }, save ? { 'goodstanding.save.v1': JSON.stringify(save) } : {}));
  await page.goto(new URL('../dist/GoodStanding.html', import.meta.url).href);
  if (save) { await page.waitForFunction(() => !document.querySelector('#contBtn').disabled); await page.click('#contBtn'); await page.waitForSelector('#carryBtn'); }
  return page;
}
const set = (now, name) => { const [who, frame, shot] = SCENES[name]; Object.assign(now, { name, verdict: '', reply: gm('The rain keeps on.', { picture: { who, shot, frame, adult: false } }) }); };
async function drawn(page, name) {
  await page.waitForSelector('#carryBtn');
  await page.waitForFunction(() => { const f = [...document.querySelectorAll('figure.plate')].pop(); return f && !f.querySelector('.ph:not(:has(img)), .pbusy') && (f.querySelector('img') || f.querySelector('.pfail')); });
  const bad = await page.locator('figure.plate').last().locator('.pfail').allTextContents();
  if (bad.length) faults.push(name + ': ' + bad.join(' '));
}
async function turn(page, now, name) { if (!wanted(name)) return; set(now, name); await page.fill('#act', 'I look around'); await page.click('#send'); await page.waitForTimeout(150); await drawn(page, name); }
const meet = (who) => midgame({ settings, contacts: [Object.assign({ trust: 2, pull: 1 }, who)] });
const plays = {
  async juno() { const now = {}, page = await open(now, meet({ id: 'p1', name: JUNO, cast: 'juno' })); await turn(page, now, 'juno-desk'); await turn(page, now, 'juno-quay'); },
  async oriel() { const now = {}, page = await open(now, meet({ id: 'p1', name: ORIEL, cast: 'oriel' })); await turn(page, now, 'oriel-pier'); },
  /* someone made on the creation form, portrait included */
  async you() {
    if (!wanted('you-ferry') && !wanted('you-oriel')) return;
    const now = { name: 'you-portrait' }, page = await open(now);
    await page.click('#newBtn'); await page.fill('#pcName', 'Nadia Vark');
    for (const id of ['skin-1', 'hair-4', 'eyes-3']) await page.check('#pk-' + id, { force: true });
    for (const [k, v] of [['cut', 'wavy'], ['tall', 'tall'], ['build', 'average'], ['bust', 'full bust']]) await page.selectOption('#pk-' + k, v);
    await page.fill('#pk-age', '29'); await page.fill('#pcLook', 'freckles across the nose, a green waxed jacket');
    notes.push({ name: 'you, on the form', prompt: await page.textContent('#idLine') });
    await page.click('#idMake'); await page.waitForSelector('#idMug img');
    set(now, wanted('you-ferry') ? 'you-ferry' : 'you-oriel'); await page.click('#beginBtn'); await page.waitForTimeout(150); await drawn(page, now.name);
    if (wanted('you-ferry')) await turn(page, now, 'you-oriel');
  }
};
await Promise.all(Object.keys(plays).map((k) => plays[k]().catch((e) => faults.push(k + ': ' + e.message.split('\n')[0]))));
await browser.close();
writeFileSync(join(out, 'notes-' + Date.now() + '.json'), JSON.stringify({ usd, checks, faults, notes }, null, 1));
console.log(JSON.stringify({ spent: '$' + usd.toFixed(4), 'text checks': checks, faults, pictures: notes.map((n) => [n.name, n.status || (n.again ? 'used again' : ''), n.model || '', n.portraits ?? '', n.checked || ''].join(' | ')) }, null, 1));
