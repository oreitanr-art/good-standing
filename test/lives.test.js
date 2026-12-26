// Several lives side by side: nothing is ever replaced, branches, loading a file, a full browser, two tabs, and leaving in the middle of a reply.
const { start, run, gm, midgame, J } = require('./stand-in');
const fs = require('fs'), path = require('path'), os = require('os');

run(async () => {
  let queue = [];
  const world = await start({ reply: () => (queue.length ? queue.shift() : gm('Snow on the roof.')) });
  const { ok, chats } = world;
  const life = (gid, name, extra) => { const s = midgame(Object.assign({ gid, savedAt: Date.now() - 864e5 }, extra)); s.pc = Object.assign({}, s.pc, { name }); return s; };
  const held = (g) => g.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('goodstanding.life.v2.')).map((k) => JSON.parse(localStorage.getItem(k))));
  const put = (g, list) => g.page.evaluate((l) => l.forEach((s) => localStorage.setItem('goodstanding.life.v2.' + s.gid, JSON.stringify(s))), list);
  const pics = (g) => g.page.evaluate(() => new Promise((res) => { const rq = indexedDB.open('goodstanding', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('pics'); rq.onsuccess = () => { const k = rq.result.transaction('pics').objectStore('pics').getAllKeys(); k.onsuccess = () => { rq.result.close(); res(k.result); }; }; }));
  const slip = (g, name) => g.page.locator('.life:visible', { hasText: name });
  const begin = async (g, name) => { await g.page.fill('#pcName', name); await g.page.click('#beginBtn'); };
  const titled = (g) => g.page.waitForFunction(() => !document.querySelector('#title').hidden && !document.querySelector('#newBtn').disabled);
  /* a save without what changes by itself */
  const bare = (s) => { const c = JSON.parse(JSON.stringify(s)); ['savedAt', 'settings'].forEach((k) => delete c[k]); return J(c); };

  // ---- a new life beside the old one ----
  let g = await world.open({ save: midgame({ settings: { tone: 'mature', pics: 'all', textModel: 'test-plain-text' } }) }), page = g.page;
  await titled(g);
  ok('with one life there is no list, and the page says a new one starts beside it', !(await page.isVisible('#shelfTitle')) && /starts beside the one you have/.test(await page.textContent('#titleNote')) && /^Scene 6 at the common room/.test(await page.textContent('#contNote')), await page.textContent('#contNote'));
  await g.resume();
  queue = [gm('Maya climbs. The lamps go by.', { picture: { shot: 'Maya on the stairs.', frame: 'wide' } })];
  await g.say('I carry the heavy end'); await page.waitForSelector('figure.plate img');
  await page.waitForFunction(() => /"img":1/.test(localStorage.getItem('goodstanding.save.v2')));
  const dov = await g.saved();
  await g.tab('more'); await page.click('#anotherBtn');
  await page.check('#cTone-explicit', { force: true }); await begin(g, 'Vesna Okoro'); await g.ready();
  let list = await held(g), now = await g.saved();
  ok('starting another life keeps the first, word for word', now.pc.name === 'Vesna Okoro' && list.length === 1 && bare(list[0]) === bare(dov), [bare(dov), list.map(bare)]);
  ok('with its own tone', list[0].settings.tone === 'mature' && now.settings.tone === 'explicit');
  ok('and its pictures', (await pics(g)).filter((k) => k.startsWith('gtest:')).length > 0);
  await g.tab('more'); await page.selectOption('#mText', 'test-role-play');
  ok('More lists the other one', (await slip(g, 'Dov Harrow').count()) === 1 && (await slip(g, 'Vesna').count()) === 0);
  await slip(g, 'Dov Harrow').locator('button', { hasText: 'Open' }).click(); await g.ready();
  now = await g.saved(); list = await held(g);
  ok('opening it brings it back as it was, and puts the other on the shelf', bare(now) === bare(dov) && list.length === 1 && list[0].pc.name === 'Vesna Okoro' && /The lamps go by/.test(await g.story()), [list.length, bare(dov), bare(now)]);
  ok('its tone comes with it, the story model stays the one picked last', now.settings.tone === 'mature' && now.settings.textModel === 'test-role-play');
  await page.waitForSelector('figure.plate img[src^="blob:"]');
  ok('and so does the picture, not made again', world.images.length + world.likes.length <= 3 && /blob:/.test(await page.getAttribute('figure.plate img', 'src')), world.images.length + world.likes.length);
  await page.reload(); await titled(g);
  ok('the title screen offers both', /Continue as Dov Harrow/.test(await page.textContent('#contBtn')) && (await slip(g, 'Vesna Okoro').count()) === 1);
  await g.shot('lives');
  ok('no sideways overflow (lives)', !(await g.overflow()));
  await slip(g, 'Vesna Okoro').locator('button', { hasText: 'Open' }).click(); await g.ready();
  ok('and opens either', (await g.saved()).pc.name === 'Vesna Okoro' && (await held(g))[0].pc.name === 'Dov Harrow');

  // ---- a branch ----
  await g.tab('more'); await slip(g, 'Dov Harrow').locator('button', { hasText: 'Open' }).click(); await g.ready();
  const tool = (t) => page.locator('#tools .tool', { hasText: t });
  await tool('Branch').click(); await page.waitForFunction(() => /kept as a second life/.test(document.querySelector('#tools').textContent));
  const fork = await g.saved(); list = await held(g);
  const copy = list.find((s) => s.pc.name === 'Dov Harrow');
  ok('a branch is a copy with an id of its own', list.length === 2 && copy.gid !== fork.gid && copy.split === 7 && J(copy.log) === J(fork.log) && J(copy.contacts) === J(fork.contacts), list.map((s) => [s.gid, s.pc.name, s.split]));
  ok('tapping twice doesn’t make two', (await tool('Branch').count()) === 0);
  await page.waitForFunction((id) => new Promise((res) => { const rq = indexedDB.open('goodstanding', 1); rq.onsuccess = () => { const k = rq.result.transaction('pics').objectStore('pics').getAllKeys(); k.onsuccess = () => { rq.result.close(); res(k.result.some((x) => x.startsWith(id + ':'))); }; }; }), copy.gid);
  const here = (await pics(g)).filter((k) => k.startsWith('gtest:')).map((k) => k.slice(6)).sort(), there = (await pics(g)).filter((k) => k.startsWith(copy.gid + ':')).map((k) => k.slice(copy.gid.length + 1)).sort();
  ok('with its own copy of the pictures', here.length > 0 && J(here) === J(there), [here, there]);
  queue = [gm('You go outside.', { chronicle: 'You went outside.' })]; await g.say('I go outside');
  ok('and can be made again once the story has moved', (await tool('Branch').count()) === 1);
  ok('playing on changes only this one', J((await held(g)).find((s) => s.gid === copy.gid)) === J(copy) && /went outside/.test(J(await g.saved())));
  await g.tab('more');
  ok('the list tells them apart', /Split off at scene 7 at the common room, played today\./.test(await slip(g, 'Dov Harrow').textContent()), await slip(g, 'Dov Harrow').textContent());
  await slip(g, 'Dov Harrow').locator('button', { hasText: 'Open' }).click(); await g.ready();
  now = await g.saved();
  ok('opening it goes back to the moment it split', now.gid === copy.gid && !/go outside/.test(await g.story()) && /The lamps go by/.test(await g.story()));
  queue = [gm('You stay in.', { chronicle: 'You stayed in.' })]; await g.say('I stay in');
  await g.tab('more');
  const both = await page.textContent('#shelfMore');
  ok('one scene, two ways', /went outside/.test(both) && !/stayed in/.test(both) && /stayed in/.test(J((await g.saved()).chronicle)) && !/went outside/.test(J(await g.saved())));

  // ---- deleting one ----
  await slip(g, 'Dov Harrow').locator('button', { hasText: 'Delete' }).click();
  ok('deleting asks first', /Erase this life and its pictures for good\?/.test(await slip(g, 'Dov Harrow').textContent()) && (await held(g)).length === 2);
  await slip(g, 'Dov Harrow').locator('button', { hasText: 'Keep it' }).click();
  ok('and can be called off', (await held(g)).length === 2 && !/for good\?/.test(await page.textContent('#shelfMore')));
  await slip(g, 'Dov Harrow').locator('button', { hasText: 'Delete' }).click(); await slip(g, 'Dov Harrow').locator('button', { hasText: 'Erase it' }).click();
  await page.waitForTimeout(150);
  let left = await pics(g);
  ok('it takes that life and its pictures, and nothing else', (await held(g)).length === 1 && !left.some((k) => k.startsWith('gtest:')) && left.some((k) => k.startsWith(copy.gid + ':')) && (await g.saved()).gid === copy.gid, left);
  await page.click('#wipeAsk'); ok('ending this one says the others stay', /Your other lives stay/.test(await page.textContent('#wipeConfirm')));
  await page.click('#wipeYes'); await titled(g); await page.waitForTimeout(150);
  left = await pics(g);
  ok('and they do', (await g.saved()) === null && (await held(g)).length === 1 && !(await page.isVisible('#contBtn')) && (await slip(g, 'Vesna Okoro').count()) === 1 && !left.some((k) => k.startsWith(copy.gid + ':')), left);
  await g.ctx.close();

  // ---- a file ----
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'good-standing-')), 'save.json');
  g = await world.open({ save: life('gtest', 'Dov Harrow') }); page = g.page; await g.resume();
  const load = async (text) => { fs.writeFileSync(file, text); await g.tab('more'); await page.setInputFiles('#saveFile', file); };
  await g.say('I wait'); const kept = await g.saved();
  await load('{"v":1,"pc":'); await page.waitForFunction(() => /isn’t a Good Standing save/.test(document.querySelector('#saveNote').textContent));
  ok('a broken file changes nothing', J(await g.saved()) === J(kept) && (await held(g)).length === 0);
  await load(J(life('gtest', 'Dov Harrow', { chronicle: ['An older copy.'] }))); await page.waitForSelector('#carryBtn:visible');
  now = await g.saved(); list = await held(g);
  ok('an older copy of the same life opens beside it, not over it', now.gid !== 'gtest' && /An older copy/.test(J(now)) && list.length === 1 && bare(list[0]) === bare(kept));
  await load(J(life('x:y/../z', 'Odd File'))); await page.waitForSelector('#carryBtn:visible');
  ok('a strange id in a file is not used', /^[\w-]+$/.test((await g.saved()).gid) && (await held(g)).length === 2);
  fs.rmSync(path.dirname(file), { recursive: true, force: true });

  // ---- no room ----
  await put(g, [1, 2, 3, 4, 5, 6].map((n) => life('gfill' + n, 'Filler ' + n)));
  await g.say('I wait again');
  await tool2(g, 'Branch').click(); await page.waitForFunction(() => /8 lives/.test(document.querySelector('#tools').textContent));
  ok('eight lives wait at most, and it says so', (await held(g)).length === 8 && /all taken\. Delete one first\. Nothing has changed/.test(await page.textContent('#tools')));
  await g.tab('more'); await page.click('#anotherBtn');
  ok('before the form for a new one, not after it', await page.isVisible('#livesNote') && !(await page.isVisible('#create')) && (await g.saved()).pc.name === 'Odd File');
  await slip(g, 'Filler 3').locator('button', { hasText: 'Open' }).click(); await page.waitForSelector('#carryBtn:visible');
  ok('changing places still works when it is full', (await g.saved()).pc.name === 'Filler 3' && (await held(g)).length === 8 && (await held(g)).some((s) => s.pc.name === 'Odd File'));
  await g.ctx.close();

  g = await world.open({ save: life('gtest', 'Dov Harrow') }); page = g.page; await put(g, [life('gb', 'Second One')]);
  await g.resume(); await g.say('I wait'); const safe = await g.saved();
  await page.evaluate(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('goodstanding.life.v2.') && !window.__room) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; });
  await g.tab('more'); await page.click('#anotherBtn'); await begin(g, 'Nobody Yet');
  ok('a full browser refuses a new life and loses nothing', await page.isVisible('#roomWarn') && /no room left/.test(await page.textContent('#roomWarn')) && bare(await g.saved()) === bare(safe) && (await held(g)).length === 1);
  await page.click('#backBtn'); await titled(g);
  await page.evaluate(() => { let n = 0; const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k) === 'goodstanding.life.v2.gb') window.__room = 1; const r = real.call(this, k, v); window.__room = 0; return r; }; });
  await slip(g, 'Second One').locator('button', { hasText: 'Open' }).click(); await page.waitForFunction(() => /no room left/.test(document.querySelector('#shelfTitle').textContent));
  ok('nor does opening one lose either of them', bare(await g.saved()) === bare(safe) && (await held(g)).length === 1 && (await held(g))[0].pc.name === 'Second One');
  await page.click('#contBtn'); await g.ready();
  await page.evaluate(() => { const real = Storage.prototype.setItem; window.__full = 1; Storage.prototype.setItem = function (k, v) { if (String(k) === 'goodstanding.save.v2' && window.__full) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; });
  await g.say('I look around'); ok('a move that can’t be saved says so in the story', /aren’t saved/.test(await page.textContent('#tools')) && bare(await g.saved()) === bare(safe));
  await page.evaluate(() => { window.__full = 0; }); await g.say('I look again');
  ok('and stops saying so once it can', !/aren’t saved/.test(await page.textContent('#tools')) && /I look around/.test(J(await g.saved())));
  await g.ctx.close();

  // ---- opening one that goes wrong ----
  g = await world.open({ save: life('gtest', 'Dov Harrow') }); page = g.page; await put(g, [life('gb', 'Second One'), life('gx', 'Broken One', { log: [null] })]);
  await g.resume(); await g.say('I wait'); const first = await g.saved(); await g.tab('more');
  await slip(g, 'Broken One').locator('button', { hasText: 'Open' }).click(); await page.waitForSelector('#livesNote:visible');
  ok('a life that can’t be read stays closed, and nothing is lost', /can’t be read/.test(await page.textContent('#livesNote')) && bare(await g.saved()) === bare(first) && (await held(g)).length === 2);
  await page.evaluate(() => { const real = Storage.prototype.setItem, raw = localStorage.getItem('goodstanding.life.v2.gb'); Storage.prototype.setItem = function (k, v) { if (String(k) === 'goodstanding.save.v2' && v !== raw) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; });
  await slip(g, 'Second One').locator('button', { hasText: 'Open' }).click(); await page.waitForSelector('#carryBtn:visible');
  ok('one whose next save doesn’t fit is still kept as it was', (await g.saved()).pc.name === 'Second One' && (await held(g)).some((s) => s.pc.name === 'Dov Harrow') && /aren’t saved/.test(await page.textContent('#tools')), [(await g.saved()).pc.name, (await held(g)).map((s) => s.pc.name)]);
  await g.ctx.close();

  // ---- leaving in the middle of a reply ----
  g = await world.open({ save: life('gtest', 'Dov Harrow'), slow: true }); page = g.page; await put(g, [life('gb', 'Second One', { chronicle: ['The other life.'] })]);
  await g.resume(); const was = await g.saved();
  await g.send('I open the hatch'); await page.waitForFunction(() => window.__feed);
  await page.evaluate(() => window.__feed('The hatch opens and '));
  await g.tab('more'); await slip(g, 'Second One').locator('button', { hasText: 'Open' }).click(); await page.waitForSelector('#carryBtn:visible');
  now = await g.saved(); list = await held(g);
  ok('a half-written reply is stopped, and lands in neither life', now.pc.name === 'Second One' && !/hatch/.test(J(now)) && !/hatch/.test(J(list)) && (await page.inputValue('#act')) === '' && list[0].turns.length === was.turns.length);
  await page.evaluate(() => { window.__fast = 1; }); await g.say('I look up');
  ok('and the other life plays on', /Snow on the roof/.test(await g.story()) && !/Snow on the roof/.test(J(await held(g))));

  // ---- two tabs ----
  const p2 = await g.ctx.newPage(); await p2.route('https://api.venice.ai/**', (r) => r.fallback()); await p2.goto(page.url());
  await p2.waitForFunction(() => !document.querySelector('#contBtn').disabled); await p2.click('#contBtn'); await p2.waitForSelector('#carryBtn');
  await p2.click('#tab-more'); await p2.locator('#shelfMore .life', { hasText: 'Dov Harrow' }).locator('button', { hasText: 'Open' }).click(); await p2.waitForSelector('#carryBtn:visible');
  /* the first tab still plays the life that the second has just put away */
  queue = [gm('Something only this tab knows.')]; await g.tab('story'); await g.say('I go on in the old tab');
  now = await g.saved(); list = await held(g);
  ok('an old tab never saves over the life another tab has opened', now.pc.name === 'Dov Harrow' && list.length === 1 && list[0].pc.name === 'Second One' && /only this tab knows/.test(J(list[0])));
  await g.tab('more');
  ok('and it lists that one', (await slip(g, 'Dov Harrow').count()) === 1);
  await page.click('#wipeAsk'); await page.click('#wipeYes'); await titled(g);
  ok('ending a life in the old tab leaves the other tab’s alone', (await g.saved()).pc.name === 'Dov Harrow' && (await held(g)).length === 0);
  await g.ctx.close();

  // ---- a browser that keeps nothing ----
  g = await world.open({ save: life('gtest', 'Dov Harrow') }); page = g.page;
  await page.addInitScript(() => { const h = { 'goodstanding.venice': 'vk-test-123456', 'goodstanding.adult': '1' }; Object.defineProperty(window, 'localStorage', { value: { getItem: (k) => h[k] || null, setItem() { throw new DOMException('blocked', 'QuotaExceededError'); }, removeItem() {}, key: () => null, length: 0 } }); });
  await page.reload(); await titled(g);
  await page.click('#newBtn'); await begin(g, 'First Try'); await g.ready();
  await g.tab('more'); await page.click('#anotherBtn'); await begin(g, 'Second Try'); await g.ready(); await g.tab('more');
  ok('lives still wait side by side until the page is closed', (await slip(g, 'First Try').count()) === 1 && /won’t keep a save/.test(await page.textContent('#saveNote')));
  await slip(g, 'First Try').locator('button', { hasText: 'Open' }).click(); await page.waitForSelector('#carryBtn:visible'); await g.tab('more');
  ok('and can be opened', (await slip(g, 'Second Try').count()) === 1);
  await g.ctx.close();

  // ---- narrow and wide ----
  for (const w of [320, 1280]) {
    g = await world.open({ save: life('gtest', 'Dov Harrow'), viewport: { width: w, height: 800 } }); await put(g, [life('gb', 'Wilhelmina-Constantinopolitana Vandersloot', { split: 3, chronicle: ['Averyveryverylongwordwithoutanyspacesatallinitwhichhastobreaksomewhere happened.'] })]);
    await g.page.reload(); await titled(g);
    const t = await g.overflow() || await g.page.evaluate(() => { const v = document.querySelector('#title'); return v.scrollWidth > v.clientWidth; });
    await g.page.click('#contBtn'); await g.ready(); await g.tab('more');
    const m = await g.overflow() || await g.page.evaluate(() => { const v = document.querySelector('#view-more'); return v.scrollWidth > v.clientWidth; });
    ok('no sideways overflow with long names at ' + w, !t && !m, [t, m]);
    await g.ctx.close();
  }
  await world.finish();

  function tool2(m, t) { return m.page.locator('#tools .tool', { hasText: t }); }
});
