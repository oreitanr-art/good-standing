// The server on its own, without a browser: the one login, the safe, what is written to its disk, and the daily copy.
// test/safe.test.js plays the game on it. Nothing here leaves this machine.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const ROOT = path.join(__dirname, '..'), SITE = path.join(ROOT, 'dist', 'server'), DAY = 864e5;
const PASS_KEY = 'k'.repeat(43), MARK = 'm'.repeat(22), CODE = '4821 7731';

let S, safe, bucket;
const made = [], folder = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-server-')); made.push(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
before(async () => { S = await import('../server/server.mjs'); safe = await import('../server/safe.mjs'); bucket = await import('../server/bucket.mjs'); });
after(async () => { for (const undo of made.reverse()) await undo(); });

/* a server of its own for each test, with a clock that can be moved. at: the paths it answers, as fetch would ask them */
async function open(o = {}) {
  const t = { clock: Date.UTC(2026, 11, 27, 12), said: [], dir: o.dir === undefined ? folder() : o.dir, cookie: '' };
  t.server = S.openServer({ dir: t.dir, site: SITE, code: CODE, now: () => t.clock, say: (x) => t.said.push(x), ...o.more });
  t.home = 'http://localhost:' + await t.server.start(0); let shut = false; t.close = async () => { if (!shut) { shut = true; await t.server.close(); } }; made.push(t.close);
  t.ask = async (method, at, body, heads = {}) => {
    const r = await fetch(t.home + at, { method, body, redirect: 'manual', headers: { ...(t.cookie && heads.cookie === undefined ? { cookie: t.cookie } : null), ...heads } }), raw = Buffer.from(await r.arrayBuffer());
    let said = null; try { said = JSON.parse(raw); } catch (e) { /* not that kind */ }
    return { status: r.status, said, raw, heads: r.headers };
  };
  t.knock = (what, heads) => t.ask('POST', '/door', JSON.stringify(what), heads);
  t.first = () => t.knock({ code: CODE, mark: MARK, rounds: 600000, key: PASS_KEY });
  /* takes the cookie along, as a browser would */
  t.enter = async (key = PASS_KEY, heads = { cookie: '' }) => { const r = await t.knock({ key }, heads); if (r.status === 200) t.cookie = r.heads.get('set-cookie').split(';')[0]; return r; };
  /* base: the tag of the version it was built on, or '' for a new life */
  t.put = (id, base, tag, body = sealed('a life'), heads = {}) => t.ask('PUT', '/safe/life/' + id, body, { 'x-base': base, 'x-tag': tag, ...heads });
  return t;
}
/* something in the shape the phone sends: a 1, twelve random bytes, and what can't be read. The server never opens it */
const sealed = (what, size = 60) => Buffer.concat([Buffer.from([1]), crypto.randomBytes(12), crypto.createHash('sha512').update(what).digest(), crypto.randomBytes(size)]);
const settled = async (o) => { const t = await open(o); await t.first(); await t.enter(); return t; };

test('before anyone has moved in, every way leads to the door, and only the code from the log opens it', async () => {
  const t = await open();
  assert.equal((await t.ask('GET', '/')).heads.get('location'), '/door');
  assert.deepEqual((await t.ask('GET', '/door.json')).said, { new: true, in: false });
  assert.ok(t.said.some((x) => /SETUP_CODE/.test(x)) && !t.said.some((x) => x.includes('4821')), 'a code of the owner’s own is not repeated in the log');
  const wrong = await t.knock({ code: '0000 0000', mark: MARK, rounds: 600000, key: PASS_KEY });
  assert.deepEqual([wrong.status, wrong.said.left], [403, 4]);
  assert.equal((await t.knock({ code: CODE, mark: 'x', rounds: 5, key: PASS_KEY })).status, 400, 'a weak recipe is not taken');
  assert.equal((await t.first()).status, 200);
  assert.deepEqual((await t.ask('GET', '/door.json')).said, { new: false, in: false, mark: MARK, rounds: 600000 });
  assert.equal((await t.knock({ code: CODE, mark: MARK, rounds: 600000, key: 'z'.repeat(43) })).status, 403, 'nobody can move in a second time');
  const lone = await open({ more: { code: '' } }); assert.match(lone.said[0], /type this code: \d{4} \d{4}$/);
});

test('without a login there is nothing: no page, no list, no life, no picture, and nothing to change', async () => {
  const t = await settled(); await t.put('g1', '', 'first-tag-1'); t.cookie = '';
  for (const at of ['/safe', '/safe/life/g1', '/safe/life/g1/1', '/safe/life/g1/versions', '/safe/pic/g1/mug', '/safe/sheet']) { const r = await t.ask('GET', at); assert.deepEqual([at, r.status, r.said], [at, 401, {}]); }
  assert.equal((await t.put('g1', 'first-tag-1', 'second-tag')).status, 401); assert.equal((await t.ask('DELETE', '/safe/life/g1')).status, 401);
  assert.equal((await t.ask('GET', '/')).status, 303);
  const forged = await t.ask('GET', '/safe', undefined, { cookie: '__Host-door=' + 'a'.repeat(43) }); assert.equal(forged.status, 401);
});

test('a wrong passphrase gets nothing. After five the door waits, longer every time, even for the right one', async () => {
  const t = await open(); await t.first();
  for (let left = 4; left >= 1; left--) { const r = await t.enter('w'.repeat(43)); assert.deepEqual([r.status, r.said.left, r.said.wait, r.heads.get('set-cookie')], [403, left, 0, null]); }
  const fifth = await t.enter('w'.repeat(43)); assert.deepEqual([fifth.status, fifth.said.wait], [403, 30]);
  assert.deepEqual([(await t.enter()).status, t.cookie], [429, ''], 'the right one waits as well');
  t.clock += 31e3; assert.equal((await t.enter('w'.repeat(43))).said.wait, 60);
  t.clock += 61e3; assert.equal((await t.enter('w'.repeat(43))).said.wait, 120);
  for (let i = 0; i < 12; i++) { t.clock += 3601e3; assert.ok((await t.enter('w'.repeat(43))).said.wait <= 3600); }
  t.clock += 3601e3; assert.equal((await t.enter()).status, 200); assert.equal((await t.enter('w'.repeat(43))).said.left, 4, 'and the count starts again');
});

test('whoever asks is told apart by the address the front door names, and never by one they made up themselves', async () => {
  const t = await open({ more: { proxied: true } }); await t.first(); const from = (ip) => ({ cookie: '', 'x-real-ip': ip });
  for (let i = 0; i < 5; i++) await t.enter('w'.repeat(43), from('203.0.113.7'));
  assert.equal((await t.enter(PASS_KEY, from('203.0.113.7'))).status, 429); assert.equal((await t.enter(PASS_KEY, from('198.51.100.2'))).status, 200, 'someone else’s wrong tries don’t lock the owner out');
  const plain = await open(); await plain.first(); for (let i = 0; i < 5; i++) await plain.enter('w'.repeat(43), from('203.0.113.' + i));
  assert.equal((await plain.enter()).status, 429, 'without a front door the header counts for nothing');
});

test('a stranger who goes on guessing from many addresses never keeps the owner out', async () => {
  const from = (n) => ({ cookie: '', 'x-real-ip': '203.0.' + (n >> 8) + '.' + (n & 255) }), home = (n) => ({ cookie: '', 'x-real-ip': '198.51.100.' + n }), t = await open({ more: { proxied: true } }); await t.first();
  for (let i = 0; i < 130; i++) await t.enter('w'.repeat(43), from(i));
  assert.equal((await t.enter(PASS_KEY, home(1))).status, 200, 'whoever hasn’t been wrong gets in');
  const slip = await t.enter('w'.repeat(43), home(2)); assert.equal(slip.status, 403); assert.ok(slip.said.wait > 0 && slip.said.wait <= 60, 'one slip meanwhile costs a minute, not an hour');
  assert.equal((await t.enter(PASS_KEY, home(2))).status, 429); t.clock += 61e3; assert.equal((await t.enter(PASS_KEY, home(2))).status, 200);
  /* thousands of addresses in a day are no longer somebody with a few of them. Then everyone gets one try a minute between them */
  const db = new DatabaseSync(path.join(t.dir, 'safe.db')); db.exec("UPDATE tries SET wrong = 6000 WHERE who = CAST('everyone' AS BLOB)"); db.close();
  await t.enter('w'.repeat(43), from(900)); assert.equal((await t.enter('w'.repeat(43), from(901))).status, 429); assert.equal((await t.enter(PASS_KEY, home(3))).status, 429); t.clock += 61e3; assert.equal((await t.enter(PASS_KEY, home(3))).status, 200);
  const bare = await open({ more: { proxied: true } }), guess = (code, n) => bare.knock({ code, mark: MARK, rounds: 600000, key: PASS_KEY }, from(n)); for (let i = 0; i < 100; i++) await guess('0000 0000', i);
  assert.equal((await guess(CODE, 200)).status, 429, 'the short code of the first visit is guarded more strictly'); bare.clock += 61e3; assert.equal((await guess(CODE, 200)).status, 200);
});

test('the login is a cookie no script can read, and it can be ended here or everywhere else', async () => {
  const t = await settled(), first = t.cookie, set = (await t.enter()).heads.get('set-cookie');
  assert.match(set, /^__Host-door=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=7776000$/);
  assert.equal((await t.ask('GET', '/safe')).status, 200);
  assert.equal((await t.ask('DELETE', '/door/others')).said.gone, 2, 'the one from moving in, and the one before this');
  assert.equal((await t.ask('GET', '/safe', undefined, { cookie: first })).status, 401);
  t.clock += 2 * DAY; assert.match((await t.ask('GET', '/safe')).heads.get('set-cookie'), /Max-Age=7776000/, 'a device in use never has to log in again');
  const out = await t.ask('DELETE', '/door'); assert.match(out.heads.get('set-cookie'), /^__Host-door=; .*Max-Age=0$/); assert.equal((await t.ask('GET', '/safe')).status, 401);
  await t.enter(); t.clock += 91 * DAY; assert.equal((await t.ask('GET', '/safe')).status, 401, 'and one that lies in a drawer does');
});

test('nothing on another site can change anything here, even with the cookie', async () => {
  const t = await settled();
  for (const heads of [{ origin: 'https://elsewhere.example' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'null' }]) {
    assert.equal((await t.put('g1', '', 'first-tag-1', undefined, heads)).status, 403, JSON.stringify(heads)); assert.equal((await t.ask('DELETE', '/door', undefined, heads)).status, 403);
  }
  assert.equal((await t.put('g1', '', 'first-tag-1', undefined, { origin: t.home, 'sec-fetch-site': 'same-origin' })).status, 200);
  assert.equal((await t.ask('GET', '/')).status, 200, 'still logged in');
});

test('an older save never replaces a newer one, and the same save twice counts once', async () => {
  const t = await settled(), a = sealed('a'), b = sealed('b'), c = sealed('c');
  assert.deepEqual((await t.put('g1', '', 'tag-aaaaaa', a)).said, { n: 1, stored: true }); t.clock += 90000;
  assert.deepEqual((await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb', b)).said, { n: 2, stored: true });
  const late = await t.put('g1', 'tag-aaaaaa', 'tag-cccccc', c); assert.deepEqual([late.status, late.said], [409, { behind: true, n: 2 }]);
  for (const base of ['', 'tag-from-another-safe']) assert.equal((await t.put('g1', base, 'tag-cccccc', c)).status, 409, 'a device that never saw this version can’t write over it either');
  assert.ok((await t.ask('GET', '/safe/life/g1')).raw.equals(b)); assert.ok((await t.ask('GET', '/safe/life/g1/1')).raw.equals(a), 'the version before is still there');
  assert.deepEqual((await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb', b)).said, { n: 2 }, 'an upload whose answer got lost comes again');
  const list = (await t.ask('GET', '/safe')).said; assert.deepEqual(list.lives.map((l) => [l.id, l.n, l.tag, l.size]), [['g1', 2, 'tag-bbbbbb', b.length]]); assert.equal(list.mark, MARK);
});

test('it keeps the last twenty versions of a life, and the last one of each day for thirty days', async () => {
  const at = (day, hour) => Date.UTC(2026, 10, 1 + day, hour), all = []; let n = 0;
  for (let day = 0; day < 50; day++) for (const hour of [9, 15, 21]) all.push({ n: ++n, at: at(day, hour) });
  const now = at(49, 22), gone = new Set(safe.toDrop(all, now)), left = all.filter((v) => !gone.has(v.n));
  assert.deepEqual(left.slice(-20).map((v) => v.n), all.slice(-20).map((v) => v.n));
  const days = left.slice(0, -20); assert.ok(days.every((v) => new Date(v.at).getUTCHours() === 21), 'the last of its day'); assert.ok(days.every((v) => now - v.at < 30 * DAY)); assert.equal(new Set(left.map((v) => Math.floor(v.at / DAY))).size, 30);
  assert.deepEqual(safe.toDrop(all.slice(0, 20), now), [], 'twenty old ones stay, however old');
  const quick = [0, 9, 60, 71, 118].map((s, i) => ({ n: i + 1, at: now + s * 1000 })); assert.deepEqual(safe.toDrop(quick, now + 12e4), [4, 3, 1], 'a reply and its picture are one moment');
  const t = await settled(); for (let i = 0; i < 26; i++) { t.clock += 60e3; await t.put('g1', i ? 'tag-number-' + (i - 1) : '', 'tag-number-' + i, undefined, { 'x-label': 'label' + i }); }
  const kept = (await t.ask('GET', '/safe/life/g1/versions')).said; assert.deepEqual([kept.length, kept[0].n, kept[19].n, kept[0].label], [20, 26, 7, 'label25']); assert.equal((await t.ask('GET', '/safe/life/g1/3')).status, 404);
});

test('it can say whether a version a device still has came before the one it holds, however long ago, and also after a copy was put back', async () => {
  const t = await settled(), after = async (base) => (await t.ask('GET', '/safe/life/g1', undefined, { 'x-base': base })).heads.get('x-follows'), last = () => 'tag-number-' + n; let n = 0;
  await t.put('g1', '', last()); for (let i = 0; i < 60; i++) { t.clock += 60e3; const base = last(); n++; await t.put('g1', base, last()); }
  assert.equal((await t.ask('GET', '/safe/life/g1/1')).status, 404, 'the first one itself is long gone'); assert.deepEqual([await after('tag-number-0'), await after('tag-number-59'), await after('tag-of-another'), await after('')], ['1', '1', null, null]);
  fs.mkdirSync(t.dir + '/copy'); await t.close(); fs.copyFileSync(path.join(t.dir, 'safe.db'), path.join(t.dir, 'copy', 'safe.db'));
  const u = await open({ dir: t.dir }); await u.enter(); await u.put('g1', last(), 'tag-on-monday'); await u.close(); fs.copyFileSync(path.join(t.dir, 'copy', 'safe.db'), path.join(t.dir, 'safe.db'));
  const v = await open({ dir: t.dir }); await v.enter(); await v.put('g1', last(), 'tag-after-the-copy'); const says = (base) => v.ask('GET', '/safe/life/g1', undefined, { 'x-base': base }).then((r) => r.heads.get('x-follows'));
  assert.deepEqual([await says(last()), await says('tag-on-monday')], ['1', null], 'what was played before the copy was put back isn’t taken for an earlier version of this');
});

test('erasing takes only the version the device knew. One that was played somewhere else since stays', async () => {
  const t = await settled(), erase = (base) => t.ask('DELETE', '/safe/life/g1', undefined, base ? { 'x-base': base } : {}); await t.put('g1', '', 'tag-aaaaaa'); await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb');
  for (const base of ['tag-aaaaaa', '']) assert.deepEqual([(await erase(base)).status, (await t.ask('GET', '/safe/life/g1')).heads.get('x-tag')], [409, 'tag-bbbbbb']);
  assert.deepEqual([(await erase('tag-bbbbbb')).status, (await t.ask('GET', '/safe')).said.gone], [200, ['g1']]); assert.equal((await erase('tag-bbbbbb')).status, 200, 'and twice is no trouble');
});

test('a life that was erased is gone for good, pictures and all, and stays gone when an old device brings it back', async () => {
  const t = await settled(); await t.put('g1', '', 'tag-aaaaaa'); await t.ask('PUT', '/safe/pic/g1/12', sealed('pic'), { 'x-tag': 'pic-tag-1' });
  assert.equal((await t.ask('DELETE', '/safe/life/g1', undefined, { 'x-base': 'tag-aaaaaa' })).status, 200);
  assert.equal((await t.ask('GET', '/safe/life/g1')).status, 404); assert.equal((await t.ask('GET', '/safe/pic/g1/12')).status, 404);
  assert.equal((await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb')).status, 410); assert.equal((await t.ask('PUT', '/safe/pic/g1/12', sealed('pic'), { 'x-tag': 'pic-tag-1' })).status, 410);
  const list = (await t.ask('GET', '/safe')).said; assert.deepEqual([list.lives, list.gone, list.used], [[], ['g1'], 0]);
});

test('pictures belong to a life, and one that no kept version mentions goes after two days', async () => {
  const t = await settled(), pic = sealed('pic', 5000), put = (name, tag) => t.ask('PUT', '/safe/pic/g1/' + name, pic, { 'x-tag': tag });
  assert.equal((await put('12', 'pic-tag-1')).status, 404, 'the life comes first');
  await t.put('g1', '', 'tag-aaaaaa', undefined, { 'x-names': '12,mug,p:maya1,../../etc/passwd,<b>' });
  for (const name of ['12', '13', 'mug', 'p:maya1']) assert.equal((await put(name, 'pic-tag-' + name.replace(':', '-') + 'xx')).status, 200, name);
  for (const bad of ['../x', 'p:', '12:c:some-model', 'index.html', '%2e%2e%2fsafe.db']) assert.equal((await put(bad, 'pic-tag-1')).status, 404, bad);
  assert.ok((await t.ask('GET', '/safe/pic/g1/12')).raw.equals(pic));
  assert.deepEqual(Object.keys((await t.ask('GET', '/safe')).said.lives[0].pics).sort(), ['12', '13', 'mug', 'p:maya1']);
  t.clock += DAY; await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb', undefined, { 'x-names': '12,mug,p:maya1' }); assert.equal((await t.ask('GET', '/safe/pic/g1/13')).status, 200, 'not yet');
  t.clock += 2 * DAY; await t.put('g1', 'tag-bbbbbb', 'tag-cccccc', undefined, { 'x-names': 'mug,p:maya1' });
  assert.equal((await t.ask('GET', '/safe/pic/g1/13')).status, 404); assert.equal((await t.ask('GET', '/safe/pic/g1/12')).status, 200, 'an earlier version still shows this one');
});

test('lives that split off from each other share their pictures, and one stays until the last life lets go of it', async () => {
  const t = await settled(), pic = sealed('pic', 5000), put = (at, tag, body) => t.ask('PUT', '/safe/pic/' + at, body, { 'x-tag': tag }), used = async () => (await t.ask('GET', '/safe')).said.used, size = sealed('a life').length;
  await t.put('g1', '', 'tag-aaaaaa', undefined, { 'x-names': '12' }); await t.put('g2', '', 'tag-bbbbbb', undefined, { 'x-names': '12' }); await put('g1/12', 'pic-tag-1', pic);
  assert.deepEqual((await put('g2/12', 'pic-tag-2')).said, { new: true }, 'one it doesn’t have, it asks for'); assert.deepEqual((await put('g2/12', 'pic-tag-1')).said, {});
  assert.ok((await t.ask('GET', '/safe/pic/g2/12')).raw.equals(pic)); assert.equal(await used(), pic.length + 2 * size, 'kept once');
  assert.equal((await t.ask('DELETE', '/safe/life/g1', undefined, { 'x-base': 'tag-aaaaaa' })).status, 200); assert.ok((await t.ask('GET', '/safe/pic/g2/12')).raw.equals(pic));
  await put('g2/12', 'pic-tag-3', sealed('another', 10)); assert.equal((await t.ask('GET', '/safe/pic/g2/12')).heads.get('x-tag'), 'pic-tag-3'); assert.equal(await used(), sealed('another', 10).length + size, 'and the old one is gone');
});

test('what wasn’t sealed, is too large, or doesn’t fit any more isn’t taken', async () => {
  const t = await settled({ more: { room: 3000 } });
  assert.equal((await t.put('g1', '', 'tag-aaaaaa', JSON.stringify({ pc: { name: 'Dov Harrow' }, log: 'x'.repeat(80) }))).status, 400, 'an open save is refused');
  assert.equal((await t.put('g1', '', 'short')).status, 400); assert.equal((await t.put('g1', 'x', 'tag-aaaaaa')).status, 400); assert.equal((await t.put('g1', '', 'tag-aaaaaa', '')).status, 400); assert.equal((await t.put('no/such', '', 'tag-aaaaaa')).status, 404);
  assert.equal((await t.put('g1', '', 'tag-aaaaaa', sealed('big', 5 * 1024 * 1024))).status, 413);
  assert.equal((await t.put('g1', '', 'tag-aaaaaa', sealed('a', 2000))).status, 200); assert.equal((await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb', sealed('b', 2000))).status, 507);
  assert.equal((await t.ask('GET', '/safe')).said.lives[0].n, 1, 'and what was there is untouched');
  const last = sealed('c', 723); assert.equal((await t.ask('PUT', '/safe/pic/g1/mug', last, { 'x-tag': 'pic-tag-1' })).status, 507, 'the last of the room'); assert.equal((await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb', last)).status, 200, 'is kept for the story');
});

test('a disk smaller than the safe may get is full in time, first for pictures and then for lives. One can still be erased, and that makes room', async () => {
  let free = 1e6; const t = await settled({ more: { disk: () => ({ all: 1e6, free }) } }), big = sealed('a', 3e5), pic = () => t.ask('PUT', '/safe/pic/g1/mug', big, { 'x-tag': 'pic-tag-1' });
  /* a minute later, or the first version would make room for the second */
  assert.equal((await t.put('g1', '', 'tag-aaaaaa', big)).status, 200); t.clock += 60e3; free = 7e5;
  assert.equal((await pic()).status, 507); assert.equal((await t.put('g1', 'tag-aaaaaa', 'tag-bbbbbb', big)).status, 200, 'the story goes on without the picture'); free = 6.5e5;
  const no = await t.put('g1', 'tag-bbbbbb', 'tag-cccccc', big); assert.deepEqual([no.status, no.said], [507, { full: true }]); assert.equal((await t.put('g2', '', 'tag-cccccc')).status, 200, 'something small still fits');
  free = 5e4; assert.equal((await t.put('g3', '', 'tag-dddddd')).status, 507); assert.equal((await t.ask('DELETE', '/safe/life/g1', undefined, { 'x-base': 'tag-bbbbbb' })).status, 200);
  /* the disk itself is as full as before. The room is inside the file */
  assert.equal((await t.put('g3', '', 'tag-dddddd')).status, 200); assert.deepEqual((await t.ask('GET', '/safe')).said.lives.map((l) => l.id).sort(), ['g2', 'g3']);
  for (const more of [{ disk: () => ({ all: 0, free: 0 }) }, { disk: () => { throw new Error('no answer'); } }]) { const u = await settled({ more }); assert.equal((await u.put('g1', '', 'tag-aaaaaa', big)).status, 200, 'a disk that doesn’t say is not a full one'); }
});

test('whoever hangs up in the middle of an upload leaves nothing behind, in the safe or in the log', async () => {
  const t = await settled(), before = t.said.length;
  await new Promise((ok) => { const q = http.request(t.home + '/safe/life/g1', { method: 'PUT', headers: { cookie: t.cookie, 'x-base': '', 'x-tag': 'tag-aaaaaa', 'content-length': 5000 } }); q.on('error', () => { /* that is what this is about */ }); q.on('close', ok); q.write(sealed('a')); setTimeout(() => q.destroy(), 60); });
  await new Promise((ok) => setTimeout(ok, 120)); assert.deepEqual(t.said.slice(before), []); assert.deepEqual((await t.ask('GET', '/safe')).said.lives, []);
});

test('the wants and settings travel the same way, one version after another', async () => {
  const t = await settled(), put = (base, tag, body) => t.ask('PUT', '/safe/sheet', body, { 'x-base': base, 'x-tag': tag }), a = sealed('a'), b = sealed('b');
  assert.equal((await t.ask('GET', '/safe/sheet')).status, 404); assert.deepEqual((await put('', 'tag-aaaaaa', a)).said, { n: 1 }); assert.equal((await put('', 'tag-bbbbbb', b)).status, 409);
  assert.deepEqual((await put('tag-aaaaaa', 'tag-bbbbbb', b)).said, { n: 2 }); assert.ok((await t.ask('GET', '/safe/sheet')).raw.equals(b));
});

test('its disk holds nothing that opens the safe, and its log nothing about anybody', async () => {
  const t = await settled({ more: { proxied: true } }), body = sealed('a'); await t.put('glife77', '', 'tag-aaaaaa', body, { 'x-real-ip': '203.0.113.7' });
  await t.enter('w'.repeat(43), { cookie: '', 'x-real-ip': '203.0.113.7' }); await t.close();
  const disk = Buffer.concat(fs.readdirSync(t.dir).map((f) => fs.readFileSync(path.join(t.dir, f)))), log = t.said.join('\n');
  assert.ok(disk.includes(body), 'the sealed life is there'); assert.ok(!disk.includes(PASS_KEY) && !disk.includes(t.cookie.split('=')[1]) && !disk.includes('203.0.113'), 'the key, the cookie and the address are not');
  assert.ok(!/glife77|tag-|203\.0|__Host/.test(log), log);
});

test('every answer says that nobody may frame it, find it or guess at it, and nothing else is on offer', async () => {
  const t = await settled();
  for (const at of ['/', '/door', '/door.json', '/safe', '/health', '/sw.js', '/nothing']) {
    const h = (await t.ask('GET', at)).heads; assert.deepEqual([h.get('x-frame-options'), h.get('x-content-type-options'), h.get('referrer-policy'), h.get('cross-origin-resource-policy')], ['DENY', 'nosniff', 'no-referrer', 'same-origin'], at);
    assert.match(h.get('x-robots-tag'), /noindex/); assert.match(h.get('strict-transport-security'), /max-age=31536000/); assert.match(h.get('content-security-policy'), /frame-ancestors 'none'/);
  }
  assert.match((await t.ask('GET', '/robots.txt')).raw.toString(), /Disallow: \//); assert.equal((await t.ask('GET', '/safe')).heads.get('cache-control'), 'no-store');
  for (const at of ['/package.json', '/index.html', '/server/server.mjs', '/%2e%2e/package.json', '/safe.db', '/.env', '/door/x', '//safe', '/%ff']) assert.ok([404, 400].includes((await t.ask('GET', at)).status), at);
  const raw = await new Promise((ok) => http.get({ port: new URL(t.home).port, path: '/../../package.json' }, (r) => { r.resume(); ok(r.statusCode); })); assert.equal(raw, 404);
  assert.equal((await t.ask('POST', '/')).status, 405); assert.equal((await t.ask('PUT', '/door', '{}')).status, 405);
});

test('the page comes packed, and only again when it has changed', async () => {
  const t = await settled(), first = await t.ask('GET', '/'), html = first.raw.toString(); assert.match(html, /<title>Good Standing/);
  assert.equal(first.heads.get('content-encoding'), 'gzip'); assert.equal(first.heads.get('cache-control'), 'private, no-cache');
  assert.equal((await t.ask('GET', '/', undefined, { 'if-none-match': first.heads.get('etag') })).status, 304); assert.equal((await t.ask('GET', '/', undefined, { 'if-none-match': 'W/' + first.heads.get('etag') })).status, 304);
  t.cookie = ''; assert.equal((await t.ask('GET', '/', undefined, { 'if-none-match': first.heads.get('etag') })).status, 303, 'which nobody learns without a login');
});

test('without a disk it takes nothing in, and says what is missing', async () => {
  const t = await open({ dir: '' }), r = await t.ask('GET', '/door'); assert.equal(r.status, 503); assert.match(r.raw.toString(), /add a volume .* with \/data/); assert.equal((await t.first()).status, 503);
  assert.equal((await t.ask('GET', '/health')).status, 200); assert.match(t.said[0], /no disk/);
});

test('it signs requests to a bucket the way Amazon’s own published examples do', () => {
  const base = { region: 'us-east-1', id: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', at: new Date('2013-05-24T00:00:00Z') }, home = 'https://examplebucket.s3.amazonaws.com';
  const of = (o) => bucket.sign({ ...base, ...o }).authorization.split('Signature=')[1];
  assert.equal(of({ method: 'GET', url: home + '/test.txt', headers: { range: 'bytes=0-9' } }), 'f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41');
  assert.equal(of({ method: 'PUT', url: home + '/test$file.text', headers: { date: 'Fri, 24 May 2013 00:00:00 GMT', 'x-amz-storage-class': 'REDUCED_REDUNDANCY' }, payload: '44ce7dd67c959e0d3524ffac1771dfbba87d2b6b4b4e99e42034a8b803f8b072' }), '98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd');
  assert.equal(of({ method: 'GET', url: home + '/?max-keys=2&prefix=J' }), '34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7');
});

test('a copy a day goes to the bucket, seven stay, and one can be put back', async () => {
  const held = new Map(), signed = [], store = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), name = decodeURIComponent(u.pathname).replace('/copies/', ''); signed.push(q.headers.authorization || ''); const parts = []; for await (const p of q) parts.push(p); const body = Buffer.concat(parts);
    if (q.method === 'PUT') { if (crypto.createHash('sha256').update(body).digest('hex') !== q.headers['x-amz-content-sha256']) { r.statusCode = 400; return r.end(); } held.set(name, body); return r.end(); }
    if (q.method === 'DELETE') { held.delete(name); r.statusCode = 204; return r.end(); }
    if (u.searchParams.get('list-type') === '2') return r.end('<ListBucketResult>' + [...held.keys()].filter((k) => k.startsWith(u.searchParams.get('prefix'))).map((k) => '<Contents><Key>' + k + '</Key></Contents>').join('') + '</ListBucketResult>');
    if (!held.has(name)) { r.statusCode = 404; return r.end(); } return r.end(held.get(name));
  });
  await new Promise((ok) => store.listen(0, ok)); made.push(() => new Promise((ok) => { store.closeAllConnections(); store.close(ok); }));
  const env = { BUCKET: 'copies', ENDPOINT: 'http://localhost:' + store.address().port, ACCESS_KEY_ID: 'an-id', SECRET_ACCESS_KEY: 'a-secret', BUCKET_STYLE: 'path' }, box = bucket.openBucket(env);
  assert.equal(bucket.openBucket({}), null); const t = await settled({ more: { bucket: box } }), a = sealed('a'), b = sealed('b');
  await t.server.copies(); assert.deepEqual([...held.keys()], [], 'nothing to copy yet');
  await t.put('g1', '', 'tag-number-0', a); await t.ask('PUT', '/safe/pic/g1/mug', sealed('pic'), { 'x-tag': 'pic-tag-1' }); await t.server.copies(); await t.server.copies();
  assert.deepEqual([...held.keys()].sort(), ['pictures-2026-12-27.db', 'safe-2026-12-27.db']); assert.ok(signed.every((s) => /^AWS4-HMAC-SHA256 Credential=an-id\/\d{8}\/auto\/s3\/aws4_request, /.test(s)) && !signed.some((s) => s.includes('a-secret')));
  t.clock += DAY; await t.server.copies(); assert.equal(held.size, 2, 'a day without play makes no new copy');
  for (let i = 1; i < 10; i++) { t.clock += DAY; await t.put('g1', 'tag-number-' + (i - 1), 'tag-number-' + i, i === 9 ? b : undefined); await t.server.copies(); }
  const names = [...held.keys()].filter((k) => k.startsWith('safe-')).sort(); assert.deepEqual([names.length, names[6]], [7, 'safe-2027-01-06.db']);
  assert.ok(t.said.filter((x) => /Copied the/.test(x)).length === 11 && !t.said.some((x) => /g1|copies\//.test(x)), t.said.join('\n'));
  // ---- the disk is lost, and a new one takes the last copy ----
  const dir = folder(); assert.equal(await S.putBack(dir, names[6], box), true); assert.equal(await S.putBack(dir, names[6], box), false, 'once is enough');
  const again = await open({ dir }); await again.enter(); assert.ok((await again.ask('GET', '/safe/life/g1')).raw.equals(b)); await again.close();
  assert.equal(await S.putBack(dir, names[0], box), true); assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('safe.db.before-')), 'what was there stays beside it');
  await assert.rejects(S.putBack(dir, 'safe-2020-01-01.db', box), /404/); await assert.rejects(S.putBack(dir, '../safe.db', box), /needs a bucket and a name/);
  // ---- a bucket that is down is no reason to stop ----
  const alone = await settled({ more: { bucket: bucket.openBucket({ ...env, ENDPOINT: 'http://localhost:9' }) } }); await alone.put('g1', '', 'tag-aaaaaa'); await alone.server.copies();
  assert.ok(alone.said.some((x) => /tried again in an hour/.test(x))); assert.equal((await alone.ask('GET', '/safe')).status, 200);
});
