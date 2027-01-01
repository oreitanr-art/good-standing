// The page as it is built: its script can start, no name is given twice, and a build with a slip in it stops instead of going out.
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), { test } = require('node:test'), assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const script = (html) => { const at = html.indexOf('<script>\n'); assert.ok(at > 0); return html.slice(at + 8, html.indexOf('</script>', at)); };

test('the script of every page that is built can start', () => {
  for (const f of ['dist/GoodStanding.html', 'dist/server/index.html', 'index.html']) assert.doesNotThrow(() => new vm.Script(script(read(f)), { filename: f }));
});
test('the page in the root is the built one, to the letter', () => { assert.ok(read('index.html') === read('dist/GoodStanding.html'), 'run npm run build'); });
test('no name is given twice at the top of the joined files', () => {
  const files = [...read('src/index.html').matchAll(/^\/\* include ((?:js|story)\/\S+?\.js)/gm)].map((m) => m[1]), seen = new Map();
  assert.ok(files.length > 30);
  for (const f of files) for (const m of read('src/' + f).matchAll(/^  (?:async )?(?:function\*?|const|let|var|class) ([A-Za-z_$][\w$]*)/gm)) { assert.ok(!seen.has(m[1]), m[1] + ' is in ' + seen.get(m[1]) + ' and in ' + f); seen.set(m[1], f); }
});
test('later stages aren’t on the page yet', () => {
  const html = read('dist/GoodStanding.html');
  for (const id of ['chatBtn', 'doorsBtn', 'columnBtn', 'hearingBtn', 'groupBtn', 'laundryBtn']) assert.ok(!html.includes(id), id);
  for (const f of ['smallHours', 'hearingCounts', 'groupOffer', 'chatSeed', 'doorCard', 'clueLine']) assert.ok(!html.includes(f), f);
});
/* a copy of what the build reads, with one thing wrong in it */
const broken = (file, more) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'good-standing-build-'));
  try {
    for (const d of ['scripts', 'src', 'server']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
    if (more) fs.appendFileSync(path.join(dir, file), more);
    const r = spawnSync(process.execPath, [path.join(dir, 'scripts/build.mjs')], { encoding: 'utf8' });
    return { code: r.status, said: r.stdout + r.stderr, page: fs.existsSync(path.join(dir, 'dist/GoodStanding.html')) || fs.existsSync(path.join(dir, 'index.html')) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
test('a second DARES, or a slip in the writing, stops the build and nothing is written', () => {
  assert.deepEqual([broken().code, broken().page], [0, true]);
  const twice = broken('src/js/jar.js', '  const DARES = [];\n'), slip = broken('src/js/week.js', '  const oops = (;\n');
  assert.ok(twice.code !== 0 && !twice.page && /'DARES' has already been declared/.test(twice.said), twice.said);
  assert.ok(slip.code !== 0 && !slip.page && /would not start/.test(slip.said), slip.said);
});
