// The game's people, places and calendar, checked without a browser: ages, looks, ties, clues, dares and the sums of the clock.
const fs = require('fs'), path = require('path'), { test } = require('node:test'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
const top = (src) => [...src.matchAll(/^  (?:const|let|var|function|async function) ([A-Za-z_$][\w$]*)|^  const [^;\n]*?, ([A-Z_]+) = /gm)].map((m) => m[1] || m[2]);
const FILES = ['cast', 'world', 'term'], source = FILES.map((f) => read('story/' + f + '.js'));
const NAMES = source.flatMap(top);
const S = new Function(source.join('\n') + '\nreturn { ' + [...new Set(NAMES.concat('FOCUS_MOD', 'RENT'))].join(', ') + ' };')();
const limits = new Function(read('js/limits.js') + '\nreturn { underage, hardStop, oneBreath, NSFW };')();
const everyText = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(everyText) : []);

test('everyone is 21 or over, and their look says the same age', () => {
  for (const c of S.CAST) { assert.ok(c.age >= 21, c.name); assert.match(c.look, new RegExp('^(woman|man) of ' + c.age + ', ')); }
});
test('everyone has a portrait, a look with the things pictures need, clothes, a manner, a want and a line they hold', () => {
  for (const c of S.CAST) {
    const file = path.join(ROOT, 'src/assets/cast', c.key + '.webp');
    assert.ok(fs.statSync(file).size < 130000, c.key);
    for (const k of ['skin', 'hair', 'eyes']) assert.match(c.look, new RegExp(k), c.key + ' ' + k);
    for (const k of ['note', 'wear', 'manner', 'want', 'wont', 'line']) assert.ok(c[k], c.key + ' ' + k);
    assert.ok(c.voice.kokoro && c.voice.eleven, c.key);
  }
  assert.equal(new Set(S.CAST.map((c) => c.voice.kokoro)).size, S.CAST.length); assert.equal(new Set(S.CAST.map((c) => c.voice.eleven)).size, S.CAST.length);
});
test('nine people have four turning points and an end each way. Dot is nobody’s partner, and Imogen not while the file is hers', () => {
  const able = S.CAST.filter((c) => c.partner !== 'never');
  assert.equal(able.length, 9);
  for (const c of able) { assert.equal(c.arc.length, 4, c.key); assert.ok(c.end.well && c.end.badly, c.key); c.arc.forEach((t) => assert.ok(t.name && t.what && t.need >= 1 && t.need <= 3)); }
  assert.equal(S.castBy('dot').partner, 'never'); assert.equal(S.castBy('imogen').partner, 'file');
});
test('nothing written here trips the word lists, so it can go into a prompt or a picture', () => {
  for (const t of everyText([S.CAST, S.ORIGINS, S.CALLINGS, S.PLACES, S.CANON, S.HOOKS, S.WEEKS, S.TIES, S.LEAKS, S.DARES, S.CHORES])) assert.ok(!limits.underage(t), t);
  for (const c of S.CAST) assert.ok(!limits.NSFW.test(c.look + ' ' + c.wear), c.key);
});
test('ordinary campus talk passes the lists, and school-age talk near romance still doesn’t', () => {
  for (const t of ['The students are 23.', 'A postgraduate and a final-year share the last of the soup.', 'She is a graduate student of 26.']) assert.ok(!limits.underage(t), t);
  assert.ok(limits.hardStop('She kissed him like in high school.')); assert.ok(limits.underage('A schoolgirl costume.'));
});
test('the ties join people who exist, once each', () => {
  assert.equal(S.TIES.length, 9);
  const seen = new Set();
  for (const t of S.TIES) { assert.ok(S.castBy(t.a) && S.castBy(t.b)); const k = [t.a, t.b].sort().join(); assert.ok(!seen.has(k)); seen.add(k); }
});
test('the clock: 144 scenes, six slots a week, and it stops at the end', () => {
  assert.equal(S.WEEKS.length * S.SLOTS.length * S.SCENES_PER_SLOT, 144);
  assert.deepEqual([S.clockAt(0).week.n, S.clockAt(0).slot.id, S.clockAt(0).left], [1, 'midday', 2]);
  assert.deepEqual([S.clockAt(11).week.n, S.clockAt(11).slot.id, S.clockAt(11).left], [1, 'endlate', 1]);
  assert.deepEqual([S.clockAt(12).week.n, S.clockAt(143).week.n, S.clockAt(143).over, S.clockAt(144).over, S.clockAt(999).week.n], [2, 12, false, true, 12]);
});
test('how late it plays: big nights, and places a step either way', () => {
  const at = (week, slot) => S.clockAt((week - 1) * 12 + slot * 2);
  assert.equal(S.levelAt(at(1, 5), 0), 2); assert.equal(S.levelAt(at(4, 5), 0), 3); assert.equal(S.levelAt(at(4, 5), 1), 3); assert.equal(S.levelAt(at(1, 0), -1), 0);
  assert.equal(S.levelAt(at(4, 1), S.PLACES.quorum.off), 2); assert.equal(S.levelAt(at(4, 1), S.PLACES.stacks.off), 0);
  assert.deepEqual([S.MISCHIEF_MOD, S.FOCUS_MOD], [[-1, 0, 1, 2], [0, 0, -1, -2]]);
  assert.ok(S.isTwist([4, 4], 2)); assert.ok(!S.isTwist([4, 4], 1)); assert.ok(!S.isTwist([4, 5], 3));
});
test('three possible leaks with five clues each, every one with an innocent reason, and none before it is due', () => {
  assert.deepEqual(Object.keys(S.LEAKS), ['amber', 'sofia', 'theo']);
  for (const k of Object.keys(S.LEAKS)) { assert.equal(S.LEAKS[k].clues.length, 5); S.LEAKS[k].clues.forEach((c) => assert.ok(c.what && c.else && c.week < 11)); assert.equal(S.cluesDue(k, 2).length, 0); assert.equal(S.cluesDue(k, 5).length, 2); }
});
test('the hearing reaches all four endings', () => {
  const h = (money, members, record, proof) => ({ money, members, record, proof });
  assert.equal(S.endingOf(h(4, 4, 4, 0)), 'saved'); assert.equal(S.endingOf(h(4, 4, 1, 1)), 'bought'); assert.equal(S.endingOf(h(3, 3, 3, 3)), 'lost'); assert.equal(S.endingOf(h(5, 5, 5, 5), true), 'sold');
  assert.deepEqual(Object.keys(S.ENDINGS).sort(), ['bought', 'lost', 'saved', 'sold']);
});
test('dares: something to draw every week, nothing bold too early, and each that involves someone is marked so', () => {
  /* more than the five that rest, even with nobody around to ask */
  assert.ok(S.daresFor(1, 1).filter((d) => !d.with).length >= 8); assert.ok(S.daresFor(1, 3).every((d) => d.bold < 3)); assert.ok(S.DARES.every((d) => ['cash', 'rumour', 'fact'].includes(d.pays) && (!d.close || d.with)));
  assert.equal(new Set(S.DARES.map((d) => d.id)).size, S.DARES.length);
  for (const d of S.DARES) if (/\b(someone|somebody|assessor|everyone|people who)\b/i.test(d.text) && d.id !== 'moustache') assert.ok(d.with, d.id);
});
test('the laundry never picks the same person twice running', () => {
  assert.equal(S.laundryPick(['a', 'b', 'c'], ['a', 'b'], 0.99), 'c'); assert.equal(S.laundryPick(['a'], ['a'], 0.5), 'a');
});
test('every stat, origin and calling fits together', () => {
  for (const c of S.CALLINGS) assert.deepEqual(Object.keys(c.stats), S.STATS);
  for (const c of S.CALLINGS) assert.equal(Object.values(c.stats).reduce((a, b) => a + b), 5);
  for (const o of S.ORIGINS) assert.ok(S.STATS.includes(Object.keys(o.bonus)[0]));
});
test('nothing of the city this was built from is left in the page', () => {
  const OLD = /\b(king ?tide\w*|tides?|tidal|salt(?:bound|ed)?|scrip|hull|wrecks?|noir|port marrow|undertone|breakwater|dows|sump|halcyon|meridel|cutler|ferry|DRAW_MOD|WIRE_MOD)\b/i;
  for (const dir of ['js', 'story', 'screens', 'styles']) for (const f of fs.readdirSync(path.join(ROOT, 'src', dir))) { const hit = read(dir + '/' + f).match(OLD); assert.equal(hit && hit[0], null, dir + '/' + f); }
  assert.ok(!OLD.test(read('index.html')));
});
test('no two files of the page use the same name for something', () => {
  const kept = fs.readdirSync(path.join(ROOT, 'src/js')).flatMap((f) => top(read('js/' + f)));
  assert.deepEqual(NAMES.filter((n) => kept.includes(n)), []); assert.equal(new Set(NAMES).size, NAMES.length);
});
