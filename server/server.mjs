// The game at the owner's own address: the page, one login, and a safe for lives and pictures. Plain Node, no packages.
//   npm run build, then npm start       opens it at http://localhost:3000, with its safe in .safe/
// On Railway it needs a volume, and finds it by itself. Other settings, none of them needed: PORT, SAFE_DIR, SETUP_CODE, SAFE_ROOM_MB,
// SAFE_RESTORE, and for the daily copy the five that a bucket hands over (see bucket.mjs).
// It writes down that it started, the first-visit code, the daily copy, and that something went wrong. Never who asked, for what, or what was in it.
import http from 'node:http';
import { createHash, randomInt } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { openSafe } from './safe.mjs';
import { openBucket } from './bucket.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOUR = 3600e3, DAY = 24 * HOUR, MB = 1024 ** 2;
const MOST = { life: 4 * MB, pic: 12 * MB, sheet: 64 * 1024, door: 4096 };
const LIFE = /^[\w-]{1,40}$/, PIC = /^(mug|\d{1,9}|p:[\w-]{1,40})$/, TAG = /^[\w-]{8,40}$/, TEXT = /^[\w-]{0,600}$/;
/* what SQLite calls it */
const DISK_FULL = 13;
const COOKIE = '__Host-door', TOKEN = new RegExp('(?:^|;\\s*)' + COOKIE + '=([\\w-]{43})(?:;|$)');
/* on every answer. The page's own policy travels inside the page, and this adds what can only be said out here: nobody may frame it */
const ALWAYS = {
  'Strict-Transport-Security': 'max-age=31536000', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
};
const NOTHING = "default-src 'none'; frame-ancestors 'none'";
const NO_DISK = '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Not ready yet</title><p>This address has no disk yet, so it can’t keep anything. In Railway, add a volume to this service with /data as its mount path, then deploy again.</p>';

class Refused extends Error { constructor(status) { super(String(status)); this.status = status; } }
/* the body of a request, or nothing at all when it is larger than it may be */
async function bodyOf(req, most) {
  if (Number(req.headers['content-length']) > most) throw new Refused(413);
  const parts = []; let size = 0;
  for await (const part of req) { size += part.length; if (size > most) throw new Refused(413); parts.push(part); }
  return Buffer.concat(parts);
}
/* what the phone sealed begins with a 1, then twelve random bytes, and ends in a seal of sixteen. Anything else was sent open by mistake, and isn't kept */
const isSealed = (b) => b.length > 29 && b[0] === 1;
/* a browser says where a request comes from. One that changes something has to come from this address itself */
function isOurs(req) {
  const site = req.headers['sec-fetch-site'], from = req.headers.origin; if (site && site !== 'same-origin') return false;
  if (!from) return true;
  try { const host = new URL(from).host; return host === req.headers.host || host === req.headers['x-forwarded-host']; } catch { return false; }
}

/* the files `npm run build` made for this address */
function filesIn(dir) {
  const page = (name) => { const body = readFileSync(path.join(dir, name)); return { body, small: gzipSync(body, { level: 9 }), tag: '"' + createHash('sha256').update(body).digest('base64url').slice(0, 22) + '"' }; };
  const open = {
    '/sw.js': ['sw.js', 'text/javascript; charset=utf-8', 'no-cache', NOTHING + "; connect-src 'self'"], '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json', 'no-cache'],
    '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'], '/icon-mask.png': ['icon-mask.png', 'image/png']
  };
  Object.values(open).forEach((f) => { f[0] = readFileSync(path.join(dir, f[0])); });
  const game = page('index.html'), build = /<meta name="page" content="([\w-]+)">/.exec(game.body.toString('utf8', 0, 4000));
  return { game, build: build ? build[1] : '', door: page('door.html'), open };
}

/* o.dir: where the safe is, or '' when there is no disk. o.site: the built files. o.code: the first-visit code. o.proxied: whether the address
   that asks is named by whoever stands in front. o.bucket, o.now, o.room, o.disk and o.say are what they sound like */
export function openServer(o) {
  const now = o.now || Date.now, say = o.say || (() => {}), files = filesIn(o.site), safe = o.dir ? openSafe(o.dir, { now, room: o.room, disk: o.disk }) : null;
  /* made up afresh at every start, until it has been used. A code of the owner's own has to be long enough to be worth guessing at */
  const plain = (c) => String(c || '').replace(/[\s-]/g, '').toLowerCase(), own = plain(o.code).length >= 6, code = own ? plain(o.code) : String(randomInt(1e8)).padStart(8, '0');

  const send = (res, status, body, heads) => { res.writeHead(status, { ...ALWAYS, 'Content-Security-Policy': NOTHING, 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8', ...heads }); res.end(body); };
  /* what the safe says carries this mark, and so do the two pages. An error page from somebody in between has none, and the game then knows that the
     safe wasn't there. While nothing runs behind the address, Railway says 404 in its place */
  const tell = (res, status, body, heads) => send(res, status, body instanceof Uint8Array ? body : JSON.stringify(body), { 'X-Safe': '1', 'Content-Type': body instanceof Uint8Array ? 'application/octet-stream' : 'application/json', ...heads });
  function show(req, res, file) {
    const heads = { 'X-Safe': '1', 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-cache', 'Content-Security-Policy': "frame-ancestors 'none'", ETag: file.tag, Vary: 'Accept-Encoding, Cookie' };
    if (String(req.headers['if-none-match'] || '').replace(/^W\//, '') === file.tag) return send(res, 304, null, heads);
    const small = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    return send(res, 200, small ? file.small : file.body, small ? { ...heads, 'Content-Encoding': 'gzip' } : heads);
  }

  /* ---------- the door ---------- */
  const tokenOf = (req) => { const m = TOKEN.exec(req.headers.cookie || ''); return m ? m[1] : ''; };
  const cookie = (token) => COOKIE + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (token ? 90 * 86400 : 0);
  function isIn(req, res) {
    const token = tokenOf(req), how = token && safe.session(token);
    if (how === 'renew') res.setHeader('Set-Cookie', cookie(token));
    return !!how;
  }
  const callerOf = (req) => { const ip = String((o.proxied && req.headers['x-real-ip']) || req.socket.remoteAddress || ''); return ip.includes(':') && !ip.startsWith('::ffff:') ? ip.split(':').slice(0, 4).join(':') : ip; };
  async function knock(req, res) {
    const from = callerOf(req), said = await bodyOf(req, MOST.door), wait = safe.waitFor(from);
    if (wait) return tell(res, 429, { wait: Math.ceil(wait / 1000) });
    let b = null; try { b = JSON.parse(said); } catch { /* said below */ }
    if (!b || !/^[\w-]{43}$/.test(b.key)) return tell(res, 400, {});
    const no = () => { const left = safe.missed(from); return tell(res, 403, { left, wait: Math.ceil(safe.waitFor(from) / 1000) }); };
    if (safe.owner()) { if (!safe.knows(b.key)) return no(); }
    /* the first visit sets the passphrase, and only whoever can read this server's log may do that */
    else {
      if (plain(b.code) !== code) return no();
      if (!/^[\w-]{22,64}$/.test(b.mark) || !Number.isInteger(b.rounds) || b.rounds < 1e5 || b.rounds > 1e7 || !safe.claim(b.mark, b.rounds, b.key)) return tell(res, 400, {});
      say('The passphrase is set. The first-visit code no longer works.');
    }
    safe.forgive(from); return tell(res, 200, {}, { 'Set-Cookie': cookie(safe.enter()) });
  }
  async function door(req, res, at) {
    if (req.method === 'GET' && at === '/door') return show(req, res, files.door);
    if (req.method === 'GET' && at === '/door.json') return tell(res, 200, { new: !safe.owner(), in: isIn(req, res), ...safe.owner() });
    if (req.method === 'POST' && at === '/door') return knock(req, res);
    if (req.method !== 'DELETE') throw new Refused(405);
    if (!isIn(req, res)) return tell(res, 401, {});
    if (at === '/door/others') return tell(res, 200, { gone: safe.leaveOthers(tokenOf(req)) });
    safe.leave(tokenOf(req)); return tell(res, 200, {}, { 'Set-Cookie': cookie('') });
  }

  /* ---------- the safe ---------- */
  /* what a write came to, as an answer */
  const verdict = (res, r) => tell(res, r.gone ? 410 : r.behind ? 409 : r.full ? 507 : r.unknown ? 404 : 200, r);
  async function keep(req, res, at) {
    if (!isIn(req, res)) return tell(res, 401, {});
    const [, , what, id, more] = at.split('/').map(decodeURIComponent), how = req.method, tag = String(req.headers['x-tag'] || ''), base = String(req.headers['x-base'] || '');
    const sealed = async (most, orNone) => { const body = await bodyOf(req, most); if (!TAG.test(tag) || (base && !TAG.test(base)) || !(isSealed(body) || (orNone && !body.length))) throw new Refused(400); return body.length ? body : null; };
    if (!what) { if (how !== 'GET') throw new Refused(405); return tell(res, 200, { ...safe.list(), page: files.build }); }
    if (what === 'sheet') {
      if (how === 'PUT') return verdict(res, safe.putSheet(base, tag, await sealed(MOST.sheet)));
      const s = safe.sheet(); return s ? tell(res, 200, s.body, { 'X-Tag': s.tag }) : tell(res, 404, {});
    }
    if (!LIFE.test(id || '')) throw new Refused(404);
    if (what === 'life') {
      if (how === 'PUT' && !more) {
        const body = await sealed(MOST.life), names = String(req.headers['x-names'] || '').split(',').filter((n) => PIC.test(n)).slice(0, 400), label = String(req.headers['x-label'] || '');
        return verdict(res, safe.putLife(id, base, tag, TEXT.test(label) ? label : '', names, body));
      }
      if (how === 'DELETE' && !more) return verdict(res, safe.erase(id, base));
      if (how === 'GET' && more === 'versions') return tell(res, 200, safe.versions(id));
      if (how === 'GET' && (!more || /^\d{1,9}$/.test(more))) { const v = safe.life(id, Number(more || 0)); return v ? tell(res, 200, v.body, { 'X-Version': v.n, 'X-Tag': v.tag, ...(base && !more && safe.came(id, base) ? { 'X-Follows': '1' } : null) }) : tell(res, 404, {}); }
    }
    if (what === 'pic' && PIC.test(more || '')) {
      if (how === 'PUT') return verdict(res, safe.putPic(id, more, tag, await sealed(MOST.pic, true)));
      if (how === 'GET') { const p = safe.pic(id, more); return p ? tell(res, 200, p.body, { 'X-Tag': p.tag }) : tell(res, 404, {}); }
    }
    throw new Refused(404);
  }

  async function handle(req, res) {
    const at = req.url.split('?')[0], reads = req.method === 'GET' || req.method === 'HEAD';
    if (at === '/health') return send(res, 200, 'ok');
    if (at === '/robots.txt') return send(res, 200, 'User-agent: *\nDisallow: /\n');
    if (!safe) return send(res, 503, NO_DISK, { 'Content-Type': 'text/html; charset=utf-8' });
    if (!reads && !isOurs(req)) throw new Refused(403);
    if (at === '/door' || at === '/door.json' || at === '/door/others') return door(req, res, at);
    if (at === '/safe' || at.startsWith('/safe/')) return keep(req, res, at);
    if (!reads) throw new Refused(405);
    const open = files.open[at]; if (open) return send(res, 200, open[0], { 'Content-Type': open[1], 'Cache-Control': open[2] || 'public, max-age=86400', ...(open[3] ? { 'Content-Security-Policy': open[3] } : null) });
    if (at !== '/') throw new Refused(404);
    return isIn(req, res) ? show(req, res, files.game) : send(res, 303, '', { Location: '/door' });
  }
  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      /* whoever asked has hung up in the middle, as a phone does on a train. Nothing was kept, and there is nobody left to tell */
      if (e.code === 'ECONNRESET') return;
      const status = e instanceof Refused ? e.status : e instanceof URIError ? 400 : e.errcode === DISK_FULL ? 507 : 500;
      if (status === 507) say('The disk is full.'); if (status === 500) say('A request failed: ' + (e.code || e.name));
      if (res.headersSent) { res.destroy(); return; }
      /* a body nobody will read is not waited for */
      if (status === 413) { res.setHeader('Connection', 'close'); res.on('finish', () => req.destroy()); }
      tell(res, status, {});
    });
  });
  /* longer than whoever stands in front keeps a quiet line open, so that it is never cut just as a request comes */
  server.keepAliveTimeout = 75e3; server.headersTimeout = 80e3; server.requestTimeout = 300e3;

  /* ---------- the daily copy ---------- */
  /* the lives, when anything has changed since yesterday's copy, and the pictures once a week. Seven copies stay, and two of the pictures */
  let copying = false;
  async function copies() {
    if (!o.bucket || !safe || copying) return;
    copying = true;
    for (const [which, change, every, stay] of [['safe', 'changed', DAY, 7], ['pictures', 'drawn', 7 * DAY, 2]]) {
      const last = Number(safe.note('copied ' + which)), start = now(); if (Number(safe.note(change)) <= last || start - last < every - HOUR) continue;
      const tmp = mkdtempSync(path.join(os.tmpdir(), 'copy-')), file = path.join(tmp, which + '.db');
      try {
        await safe.copy(which, file); await o.bucket.put(which + '-' + new Date(start).toISOString().slice(0, 10) + '.db', file); safe.keep('copied ' + which, start);
        for (const old of (await o.bucket.names(which + '-')).sort().slice(0, -stay)) await o.bucket.drop(old);
        say('Copied the ' + (which === 'safe' ? 'lives' : 'pictures') + ' to the bucket.');
      } catch (e) { say('The copy of the ' + (which === 'safe' ? 'lives' : 'pictures') + ' didn’t work: ' + e.message + '. It is tried again in an hour.'); }
      finally { rmSync(tmp, { recursive: true, force: true }); }
    }
    copying = false;
  }
  const timer = setInterval(copies, HOUR); timer.unref();

  async function start(port) {
    await new Promise((ok, no) => { server.once('error', no); server.listen(port, () => { server.off('error', no); ok(); }); });
    if (!safe) say('There is no disk. Add a volume to this service, with /data as its mount path, and deploy again.');
    else if (!safe.owner()) say(own ? 'Nobody has set a passphrase yet. Open the address and type the code from SETUP_CODE.' : 'Nobody has set a passphrase yet. Open the address and type this code: ' + code.slice(0, 4) + ' ' + code.slice(4));
    return server.address().port;
  }
  async function close() { clearInterval(timer); const shut = new Promise((ok) => server.close(ok)); server.closeAllConnections(); await shut; if (safe) safe.close(); }
  return { start, close, copies, code };
}

/* Puts a copy from the bucket back in place of what is on the disk, once for each name given. What was there stays beside it */
export async function putBack(dir, name, bucket) {
  const m = /^(safe|pictures)-\d{4}-\d\d-\d\d\.db$/.exec(name), done = path.join(dir, 'restored.txt');
  if (!m || !bucket) throw new Error('SAFE_RESTORE needs a bucket and a name like safe-2026-12-26.db');
  if (existsSync(done) && readFileSync(done, 'utf8') === name) return false;
  const file = path.join(dir, m[1] + '.db'), part = file + '.part'; await bucket.fetch(name, part);
  /* it has to open, and to hold what it should, before anything is moved */
  const db = new DatabaseSync(part, { readOnly: true }); db.prepare('SELECT COUNT(*) FROM ' + (m[1] === 'safe' ? 'versions' : 'pics')).get(); db.close();
  for (const end of ['-wal', '-shm']) rmSync(part + end, { force: true });
  for (const end of ['', '-wal', '-shm']) if (existsSync(file + end)) renameSync(file + end, file + '.before-' + name + end);
  renameSync(part, file); writeFileSync(done, name); return true;
}

async function main(env) {
  const say = (t) => console.log(t), onRailway = !!(env.RAILWAY_ENVIRONMENT_NAME || env.RAILWAY_PROJECT_ID), dir = env.SAFE_DIR || env.RAILWAY_VOLUME_MOUNT_PATH || (onRailway ? '' : path.join(root, '.safe'));
  const site = path.join(root, 'dist', 'server'), bucket = openBucket(env);
  if (!existsSync(path.join(site, 'index.html'))) { console.error('Run npm run build first.'); process.exitCode = 1; return; }
  if (dir) mkdirSync(dir, { recursive: true });
  if (dir && env.SAFE_RESTORE && await putBack(dir, env.SAFE_RESTORE, bucket)) say('Put ' + env.SAFE_RESTORE + ' back. What was there is still on the disk.');
  const s = openServer({ dir, site, bucket, say, code: env.SETUP_CODE, proxied: onRailway, room: env.SAFE_ROOM_MB ? Number(env.SAFE_ROOM_MB) * MB : undefined });
  const port = await s.start(Number(env.PORT) || 3000);
  say('Good Standing is open' + (onRailway ? '' : ' at http://localhost:' + port) + '. Daily copies: ' + (bucket ? 'on' : 'off, no bucket') + '.');
  let leaving = false; const leave = () => { if (leaving) return; leaving = true; s.close().then(() => process.exit(0)); };
  process.on('SIGTERM', leave); process.on('SIGINT', leave);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main(process.env).catch((e) => { console.error(e.message); process.exitCode = 1; });
