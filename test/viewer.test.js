// Opened somewhere else than in a browser: in an app's own viewer, which may block forms, storage and Venice, or not run the page at all.
const { start, run, gm, midgame, KEY, J, OUT } = require('./stand-in');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const FILE = path.join(__dirname, '..', 'dist', 'GoodStanding.html'), PAGE = fs.readFileSync(FILE, 'utf8');
const viewer = (name, head, frame) => { const f = path.join(OUT, name); fs.writeFileSync(f, '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + head + '<body style="margin:0"><iframe style="border:0;width:100vw;height:100vh;display:block" ' + frame + '></iframe>'); return pathToFileURL(f).href; };

run(async () => {
  const world = await start({ reply: () => gm('Snow on the roof. Somebody laughs downstairs.'), allowed: [/Content Security Policy/, /ERR_FAILED/] });
  const { ok, chats } = world;
  const SMALL = { width: 390, height: 520 };

  // ---- a viewer that blocks forms and storage. A blocked form also leaves an error, which the last check of this file would find ----
  ok('nothing on the page is a form', !/<form\b|type="submit"|\.type = 'submit'|requestSubmit|\.submit\(|el\('form'|createElement\('form'\)/.test(PAGE));
  let g = await world.open({ blank: true, viewport: SMALL, page: viewer('viewer.html', '', 'sandbox="allow-scripts" src="../../dist/GoodStanding.html"') }), page = g.page;
  const f = page.frameLocator('iframe'), inside = (fn, a) => page.frames()[1].evaluate(fn, a), ready = () => f.locator('#carryBtn, [data-pace]').first().waitFor();
  const inView = (id) => inside((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }, id);
  await f.locator('#whereNote').waitFor();
  ok('the title says at once that nothing is kept there, and where to go', /can’t keep your game.*open it in a browser/.test(await f.locator('#whereNote').innerText()) && await inView('whereNote'));
  await f.locator('#keyTitleIn').fill(KEY); await f.locator('#keyTitle button', { hasText: 'Save key' }).click();
  await f.locator('#keyTitle .note', { hasText: 'Key works' }).waitFor();
  ok('and doesn’t claim to keep the key', /forgotten when you close the page/.test(await f.locator('#keyTitle').innerText()) && !/in this browser/.test(await f.locator('#keyTitle').innerText()));
  await inside(() => { document.getElementById('title').scrollTop = 0; }); await g.shot('viewer-title');
  await f.locator('#adult').check(); await f.locator('#newBtn').click();
  await f.locator('#cWantsBtn').click();
  ok('the way out of the wants sheet is in sight from the start', await inView('wsDone'));
  await f.locator('#wsWho-women').check({ force: true }); await f.locator('#wsPace-fast').check({ force: true }).catch(() => {}); await g.shot('viewer-wants');
  await f.locator('#wsDone').click();
  ok('Done closes it and keeps what was picked', !(await inside(() => document.getElementById('wantsSheet').open)) && /Interested in women/i.test(await f.locator('#cWantsLine').innerText()));
  await f.locator('#pcName').fill('Dov Harrow'); await page.keyboard.press('Enter');
  ok('on a phone Enter puts the keyboard away and doesn’t start the game', await f.locator('#create').isVisible() && chats.length === 0 && await inside(() => document.activeElement === document.body));
  await f.locator('#beginBtn').click(); await ready();
  ok('the game starts', chats.length === 1 && /Snow on the roof/.test(await f.locator('#view-story').innerText()));
  await f.locator('#act').fill('I look downstairs'); await f.locator('#send').click(); await f.locator('#send', { hasText: 'Act' }).waitFor(); await ready();
  ok('a move is sent and answered', chats.length === 2 && /I look downstairs/.test(await f.locator('#view-story').innerText()));
  ok('no reminder to download a save, which this viewer would block too', (await f.locator('.unkept').count()) === 0);
  await f.locator('#tab-people').click(); await f.locator('#writeBtn').click();
  await f.locator('#wr-name').fill('Vera Moss'); await f.locator('#wr-age').fill('41'); await f.locator('#wrSave').click(); await f.locator('.who', { hasText: 'Vera Moss' }).waitFor();
  ok('someone can be written in', true);
  await f.locator('.who', { hasText: 'Vera Moss' }).locator('.looksbox .tool, .tool', { hasText: 'Change' }).first().click();
  await f.locator('#lk-look').fill('woman of 41, brown skin, grey braid, tall'); await f.locator('#lk-look').locator('xpath=ancestor::div[contains(@class,"write")]').locator('.primary').click();
  await f.locator('#lk-look').waitFor({ state: 'detached' });
  ok('and their looks changed', /grey braid/.test(await f.locator('.who', { hasText: 'Vera Moss' }).innerText()));
  await f.locator('#tab-more').click();
  ok('More says a save may not be possible there', /may block the download/.test(await f.locator('#saveNote').innerText()));
  await g.ctx.close();

  // ---- a viewer that blocks every other site, Venice included ----
  const escaped = PAGE.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  g = await world.open({ blank: true, viewport: SMALL, page: viewer('viewer-blocks.html', '<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'">', 'sandbox="allow-scripts" srcdoc="' + escaped + '"') }); page = g.page;
  const b = page.frameLocator('iframe');
  await b.locator('#whereNote', { hasText: 'blocks Venice' }).waitFor();
  ok('it says the game can’t run there, and what to do', /can’t run in it\. Download the file and open it in a browser/.test(await b.locator('#whereNote').innerText()));
  await b.locator('#keyTitleIn').fill(KEY); await b.locator('#keyTitle button', { hasText: 'Save key' }).click();
  await b.locator('#keyTitle .note', { hasText: 'blocks Venice' }).waitFor(); await b.locator('#adult').check();
  ok('and nobody makes a character for nothing', await b.locator('#newBtn').isDisabled() && await b.locator('#loadBtn').isDisabled());
  await page.frames()[1].evaluate(() => { document.getElementById('title').scrollTop = 0; }); await g.shot('viewer-blocked');
  await g.ctx.close();

  // ---- a viewer that runs no scripts at all ----
  const c = await world.browser.newContext({ viewport: SMALL, javaScriptEnabled: false }), still = await c.newPage(); await still.goto(pathToFileURL(FILE).href);
  ok('without scripts the title still says what to do', /can’t run the game\. Open the file in a browser/.test(await still.locator('noscript .halt').innerText()));
  await c.close();

  // ---- a browser that keeps nothing: a save file is the way back ----
  g = await world.open({ blank: true, forgets: true }); page = g.page;
  await page.waitForSelector('#whereNote:not([hidden])');
  ok('a browser that keeps nothing says to take a save', /Download a save before you leave, and load it here next time/.test(await page.textContent('#whereNote')));
  await page.fill('#keyTitleIn', KEY); await page.click('#keyTitle button'); await page.waitForFunction(() => /Key works/.test(document.querySelector('#keyTitle').textContent));
  await page.check('#adult'); await page.click('#newBtn'); await page.fill('#pcName', 'Dov Harrow'); await page.click('#beginBtn'); await g.ready();
  await g.say('I wait'); ok('it doesn’t nag from the first line', !(await page.$('.unkept')));
  await g.say('I wait some more'); await page.waitForSelector('.unkept'); await page.locator('.unkept').scrollIntoViewIfNeeded(); await g.shot('viewer-unkept');
  let warned = 0; page.on('dialog', (d) => { warned += d.type() === 'beforeunload' ? 1 : 0; d.dismiss(); });
  await page.close({ runBeforeUnload: true }); await page.waitForTimeout(400);
  ok('closing the page then asks first', warned === 1);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.unkept button:has-text("Download save")')]), file = path.join(OUT, 'viewer-save.json');
  await dl.saveAs(file); const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok('one tap takes a save, and the reminder goes', kept.pc.name === 'Dov Harrow' && kept.log.filter((e) => e.t === 'gm').length === 3 && !(await page.$('.unkept')));
  ok('without the key in it', !fs.readFileSync(file, 'utf8').includes(KEY));
  for (let i = 0; i < 4; i++) await g.say('I wait'); const early = await page.$('.unkept'); await g.say('I wait');
  ok('it comes back five scenes later, not before', !early && !!(await page.$('.unkept')));
  await page.click('.unkept button:has-text("Not now")'); ok('and can be put off', !(await page.$('.unkept')));
  await g.ctx.close();

  g = await world.open({ blank: true, forgets: true }); page = g.page;
  ok('a save can’t be loaded before someone says they’re an adult', await page.isDisabled('#loadBtn'));
  await page.fill('#keyTitleIn', KEY); await page.click('#keyTitle button'); await page.waitForFunction(() => /Key works/.test(document.querySelector('#keyTitle').textContent)); await page.check('#adult');
  const broken = path.join(OUT, 'viewer-broken.json'); fs.writeFileSync(broken, '{"v":1,"pc":'); await page.setInputFiles('#saveFile', broken);
  await page.waitForFunction(() => /isn’t a Good Standing save/.test(document.querySelector('#shelfTitle').textContent)); ok('a file that isn’t a save says so on the title', await page.isVisible('#title'));
  await page.setInputFiles('#saveFile', file); await g.ready();
  ok('the save opens from the title, where it left off', /I wait some more/.test(await g.story()) && !(await page.$('.unkept')));
  await g.ctx.close(); [file, broken].forEach((x) => fs.rmSync(x));

  // ---- the browser that Android lends to apps, which isn't in a frame ----
  g = await world.open({ blank: true, forgets: true, agent: 'Mozilla/5.0 (Linux; Android 15; Phone; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36' }); await g.page.waitForSelector('#whereNote:not([hidden])');
  ok('an app without a frame is known for what it is', /This viewer can’t keep your game.*open it in a browser/.test(await g.page.textContent('#whereNote')));
  await g.ctx.close();

  // ---- a browser as it should be ----
  g = await world.open({ save: midgame() }); page = g.page; await page.waitForFunction(() => !document.querySelector('#contBtn').disabled);
  ok('an ordinary browser gets no such note', !(await page.isVisible('#whereNote')) && /ending 3456\. It is sent only to Venice/.test(await page.textContent('#keyTitle')) && /saved in this browser/.test(await page.textContent('#keyTitle')));
  ok('nothing runs off the side of the title', !(await g.overflow())); await g.shot('title-with-a-life');
  const life = path.join(OUT, 'viewer-life.json'); fs.writeFileSync(life, J(midgame({ gid: 'gother', pc: Object.assign({}, midgame().pc, { name: 'Other One' }) }))); await page.setInputFiles('#saveFile', life); await g.ready(); fs.rmSync(life);
  ok('a save loaded on the title goes beside the life that was there', (await g.saved()).pc.name === 'Other One' && (await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('goodstanding.life.v2.') === 0).map((k) => JSON.parse(localStorage[k]).pc.name))).join() === 'Dov Harrow');
  ok('pulling down doesn’t reload the page', await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY + getComputedStyle(document.body).overscrollBehaviorY) === 'containcontain');
  await g.ctx.close();

  g = await world.open({}); page = g.page; await page.route('https://api.venice.ai/**', (r) => r.abort()); await page.reload(); await page.waitForSelector('#whereNote:not([hidden])');
  ok('without a connection the title says so and offers another try', /can’t reach Venice\. Check your connection/.test(await page.textContent('#whereNote')) && await page.isEnabled('#newBtn')); await g.shot('viewer-offline');
  await page.unroute('https://api.venice.ai/**'); await g.back(); await page.click('#whereNote button'); await page.waitForSelector('#whereNote', { state: 'hidden' }); ok('which works once the connection is back', true);
  await g.ctx.close();

  // ---- at a desk Enter still does what the button does ----
  g = await world.open({ mouse: true, viewport: { width: 1280, height: 800 } }); page = g.page; const before = chats.length;
  await page.click('#newBtn'); await page.click('#cWantsBtn'); await page.waitForTimeout(150); await g.shot('viewer-wants-wide');
  ok('the sheet stays within a wide screen', await page.evaluate(() => { const d = document.getElementById('wantsSheet'); return d.scrollWidth <= d.clientWidth; }));
  await page.click('#wsDone'); await page.fill('#pcName', 'Dov Harrow'); await page.press('#pcName', 'Enter'); await g.ready(); ok('Enter in the name starts the game', chats.length === before + 1);
  await page.fill('#act', 'I look up'); await page.press('#act', 'Shift+Enter'); const two = await page.inputValue('#act'); await page.press('#act', 'Enter'); await page.waitForFunction(() => /I look up/.test(document.querySelector('#view-story').textContent)); await g.ready();
  ok('Enter sends a move, and Shift with it starts a new line', two === 'I look up\n' && chats.length === before + 2);
  await g.ctx.close();
  ['viewer.html', 'viewer-blocks.html'].forEach((x) => fs.rmSync(path.join(OUT, x)));
  await world.finish();
});
