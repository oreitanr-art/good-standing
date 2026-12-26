// The owner's own copy, which has their key inside. Made here with a made-up key, away from the real one.
const { start, run, gm, KEY, OUT } = require('./stand-in');
const { spawnSync } = require('child_process'), { pathToFileURL } = require('url'), { inflateRawSync } = require('zlib');
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');

run(async () => {
  const world = await start({ reply: () => gm('Rain walks along the pier.'), allowed: [/status of 401/] }), { ok, chats } = world;
  const file = path.join(OUT, 'own-copy-with-my-key.html');
  const make = (key) => { const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/build.mjs'), '--mine', '--out', file], { env: Object.assign({}, process.env, { VENICE_API_KEY: key }), encoding: 'utf8' }); return { code: r.status, said: r.stdout + r.stderr }; };

  // ---- making it ----
  fs.rmSync(file, { force: true });
  const none = make('');
  ok('without a key it isn’t made, and says what to do', none.code === 1 && /Put your Venice key in \.env/.test(none.said) && !fs.existsSync(file), none);
  const made = make(KEY);
  ok('the key goes into the file and is never printed', made.code === 0 && fs.readFileSync(file, 'utf8').split(KEY).length === 2 && !made.said.includes(KEY) && /don't share it/.test(made.said), made);
  ok('only you can read the file here', process.platform === 'win32' || (fs.statSync(file).mode & 0o077) === 0);
  const page0 = fs.readFileSync(path.join(ROOT, 'dist', 'GoodStanding.html')), zip = fs.readFileSync(path.join(ROOT, 'dist', 'good-standing-site.zip'));
  const from = 30 + zip.readUInt16LE(26), inZip = inflateRawSync(zip.subarray(from, from + zip.readUInt32LE(18)));
  ok('the ordinary page and the site zip hold no key', page0.includes("const OWN_KEY = '';") && !/VENICE_(ADMIN|INFERENCE)_KEY_/.test(page0) && inZip.equals(page0));
  ok('Git ignores it, wherever it is saved', ['GoodStanding-with-my-key.html', 'dist/GoodStanding-with-my-key.html', 'docs/GoodStanding-with-my-key (1).html'].every((f) => spawnSync('git', ['check-ignore', '-q', f], { cwd: ROOT }).status === 0));

  // ---- playing it ----
  const g = await world.open({ blank: true, page: pathToFileURL(file).href }), page = g.page;
  ok('it never asks for a key', !(await page.isVisible('#keyTitle')) && !/Save a Venice API key/.test(await page.textContent('#titleNote')));
  await page.check('#adult'); await page.click('#newBtn');
  await page.fill('#pcName', 'Dov Harrow'); await page.fill('#pcLook', 'tall man in his forties'); await page.click('#beginBtn'); await g.ready();
  ok('a new life starts straight away', chats.length === 1 && /Rain walks along the pier/.test(await g.story()));
  const held = () => page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
  ok('the key isn’t copied into the browser’s storage or shown', !(await held()).includes(KEY) && !(await page.evaluate(() => document.body.innerText)).includes(KEY));
  await g.tab('more');
  const box = page.locator('#keyMore');
  ok('More says it is built in, and there is nothing to forget', /built into this copy, ending 3456/.test(await box.textContent()) && (await box.locator('button', { hasText: 'Forget key' }).count()) === 0);
  await box.locator('.note').scrollIntoViewIfNeeded(); await g.shot('own-copy');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#saveDown')]);
  ok('a downloaded save leaves it out', !fs.readFileSync(await dl.path(), 'utf8').includes(KEY));

  // ---- another key by hand ----
  await page.fill('#keyMoreIn', 'vk-another-key-0001'); await box.locator('button', { hasText: 'Save key' }).click();
  await page.waitForFunction(() => /rejected that key/.test(document.querySelector('#keyMore').textContent));
  ok('a key typed by hand goes first', (await held()).includes('vk-another-key-0001'));
  await box.locator('button', { hasText: 'Use the built-in key' }).click();
  ok('and one tap goes back to the built-in one', /built into this copy/.test(await box.textContent()) && !(await held()).includes('vk-another-key-0001'));
  await page.fill('#keyMoreIn', KEY); await box.locator('button', { hasText: 'Save key' }).click();
  await page.waitForFunction(() => !/Checking the key/.test(document.querySelector('#keyMore').textContent));
  ok('typing the built-in key by hand doesn’t store it either', !(await held()).includes(KEY));
  await g.tab('story'); await g.say('I wait');
  await page.reload(); await g.resume();
  ok('it still plays after a reload', chats.length === 2 && /Rain walks/.test(await g.story()) && !/rejected/.test(await g.story()));

  // ---- where the browser keeps nothing ----
  const c = await world.browser.newContext({ viewport: { width: 390, height: 760 } }), bare = await c.newPage();
  await bare.route('https://api.venice.ai/**', (r) => r.abort());
  await bare.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
  await bare.goto(pathToFileURL(file).href); await bare.check('#adult');
  ok('and it works where the browser refuses to store anything', await bare.isEnabled('#newBtn'));
  await c.close(); await g.ctx.close();
  fs.rmSync(file, { force: true });
  await world.finish();
});
