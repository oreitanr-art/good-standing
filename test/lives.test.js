// Several lives side by side: nothing is ever replaced, branches, loading a file, a full browser, two tabs, and leaving in the middle of a reply.
const { start, run, gm, midgame, J } = require('./stand-in');
const fs = require('fs'), path = require('path'), os = require('os');

run(async () => {
  let queue = [];
  const world = await start({ reply: () => (queue.length ? queue.shift() : gm('Snow on the roof.')) });
  const { ok, chats, images, likes, asks } = world, spent = () => chats.length + images.length + likes.length + asks.length;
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

  // ---- the same life in two windows, a tab and the app on the home screen ----
  /* a window that nobody looks at does nothing by itself, and neither does this */
  const look = (w, yes) => w.page.evaluate((y) => { Object.defineProperty(document, 'visibilityState', { value: y ? 'visible' : 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, yes);
  const moves = (s) => s.log.filter((e) => e.t === 'you').map((e) => /(\w+)\W*$/.exec(e.text)[1]).join();
  queue = []; g = await world.open({ save: life('gtest', 'Dov Harrow', { settings: { tone: 'mature', pics: 'all' } }) }); page = g.page; await g.resume(); await look(g, false);
  queue = [gm('Maya climbs. The lamps go by.', { picture: { shot: 'Maya on the stairs.', frame: 'wide' } })]; await g.say('I carry it upstairs'); await page.waitForSelector('figure.plate img'); await page.waitForFunction(() => /"img":1/.test(localStorage.getItem('goodstanding.save.v2')));
  const app = await world.open({ beside: g }); await app.resume(); await app.say('I knock twice');
  await app.tab('more'); await app.page.click('#wantsBtn'); await app.page.fill('#wsNeverOwn', 'marzipan'); await app.page.click('#wsDone');
  const paid = spent(); await look(g, true); ok('a window that is looked at again goes on from what the other one played', /knock twice/.test(await g.story()) && /in another window\. Here it has caught up/.test(await g.story()), (await g.story()).slice(-400));
  await page.waitForTimeout(300); ok('and that alone asks Venice for nothing', spent() === paid, spent() - paid);
  await look(app, false); await g.say('I count slowly');
  ok('it is still one life, and a limit set over there counts here', (await held(g)).length === 0 && moves(await g.saved()) === 'back,upstairs,twice,slowly' && /marzipan/.test(J(chats[chats.length - 1])), moves(await g.saved()));

  await app.tab('story'); await app.say('I whistle'); now = await g.saved(); list = await held(g);
  ok('when both have gone on, both stay', list.length === 1 && moves(now) === 'back,upstairs,twice,slowly' && moves(list[0]) === 'back,upstairs,twice,whistle' && now.gid === 'gtest' && list[0].gid !== 'gtest', [moves(now), list.map(moves)]);
  await app.page.waitForFunction(() => document.querySelectorAll('figure.plate img[src^="blob:"]').length === 3); const drawn = (await pics(app)).filter((k) => k.startsWith(list[0].gid + ':'));
  ok('and the one that came second says so. Every picture it shows came along', /in two windows at once, so now there are two of it/.test(await app.story()) && (await app.page.locator('figure.plate').count()) === 3 && drawn.length === 3, drawn);
  await app.page.locator('#tools .tool', { hasText: 'Another take' }).click(); await app.ready(); await app.page.locator('#tools .tool', { hasText: 'Undo' }).click();
  ok('neither another take nor undo brings the old name back', J(await g.saved()) === J(now) && (await held(g)).length === 1 && moves((await held(g))[0]) === 'back,upstairs,twice', [(await held(g)).map((s) => [s.gid, moves(s)])]);
  await look(g, false); await look(g, true); ok('a window that has missed nothing says nothing', !/another window|two windows/.test(await g.story()));

  await g.ctx.close(); g = await world.open({ save: life('gtest', 'Dov Harrow') }); page = g.page; await put(g, [life('gb', 'Second One')]); await page.reload(); await titled(g); await look(g, false);
  const over = await world.open({ beside: g }); await over.resume(); await over.say('I climb out');
  await page.click('#contBtn'); await g.ready(); ok('going on from the title starts where the other window has got to', moves(await g.saved()) === 'back,out' && /climb out/.test(await g.story()));
  await page.reload(); await titled(g); await look(g, false); await over.say('I climb back in'); await slip(g, 'Second One').locator('button', { hasText: 'Open' }).click(); await g.ready();
  list = await held(g); ok('and opening another life there keeps all of it', (await g.saved()).pc.name === 'Second One' && list.length === 1 && moves(list[0]) === 'back,out,in', list.map(moves));

  /* an old window that has nothing of its own to add */
  const open = async (w, name) => { await w.tab('more'); await slip(w, name).locator('button', { hasText: 'Open' }).click(); await w.ready(); await w.tab('story'); };
  await look(over, false); await open(g, 'Dov Harrow'); await g.say('I sneeze'); await open(over, 'Second One');
  list = await held(g); ok('an old window that only puts its life aside leaves the newer one there, and doesn’t make two of it', (await over.saved()).pc.name === 'Second One' && list.length === 1 && list[0].gid === 'gtest' && moves(list[0]) === 'back,out,in,sneeze', list.map((s) => [s.gid, moves(s)]));
  await open(over, 'Dov Harrow'); await over.say('I nod'); await g.tab('more'); await page.click('#wipeAsk'); await page.click('#wipeYes'); await titled(g);
  now = await g.saved(); ok('erasing a life in an old window doesn’t take what was played in the other one since', now.gid === 'gtest' && moves(now) === 'back,out,in,sneeze,nod' && /Dov Harrow’s life had gone further in another window/.test(await page.textContent('#shelfTitle')) && /Continue as Dov Harrow/.test(await page.textContent('#contBtn')), [moves(now), await page.textContent('#title')]);

  /* side by side on a computer */
  await look(g, true); await look(over, true); await g.resume(); await over.say('I yawn'); await page.waitForFunction(() => /I yawn[^]*Snow on the roof/.test(document.querySelector('#view-story').textContent));
  await page.fill('#act', 'half a thought'); await over.say('I stretch'); await page.waitForFunction(() => /I stretch/.test(document.querySelector('#view-story').textContent));
  ok('two windows side by side stay one life, and what is being typed stays', (await page.inputValue('#act')) === 'half a thought' && (await held(g)).length === 1 && moves(await g.saved()).endsWith('nod,yawn,stretch'), (await held(g)).map(moves));
  /* a picture is still being drawn in one while the other goes on */
  let come; const waits = new Promise((r) => { come = r; }); await page.fill('#act', ''); await page.evaluate(() => document.querySelector('#mPics-all').click()); await look(over, false); await page.route(/\/image\//, async (r) => { await waits; await r.fallback(); });
  queue = [gm('Maya waves from the landing.', { picture: { shot: 'Maya on the landing.', frame: 'wide' } })]; await g.say('I wave up'); await look(g, false); await look(over, true); await over.say('I walk on'); come();
  await page.waitForFunction(() => /I walk on/.test(document.querySelector('#view-story').textContent)); const wave = (await g.saved()).log.find((e) => /from the landing/.test(e.text));
  for (const w of [g, over]) await w.page.waitForSelector('.plate[data-id="' + wave.id + '"] img[src^="blob:"]'); now = await g.saved();
  ok('a picture that is finished in an old window comes along into the newer story, and shows in both', (await held(g)).length === 1 && moves(now).endsWith('stretch,up,on') && now.log.find((e) => e.id === wave.id).img === 1, [(await held(g)).map(moves), moves(now)]);
  /* and the other way round: this one goes on while the other is still drawing */
  let come2; const waits2 = new Promise((r) => { come2 = r; }); await over.page.route(/\/image\//, async (r) => { await waits2; await r.fallback(); }); await look(g, false);
  queue = [gm('Theo looks up from the stove.', { picture: { shot: 'Theo at the stove.', frame: 'wide' } })]; await over.say('I look in'); await look(over, false); await look(g, true); await page.waitForFunction(() => /I look in/.test(document.querySelector('#view-story').textContent));
  let answer; queue = [new Promise((r) => { answer = () => r(gm('You sit. The kettle takes its time.')); })]; await g.send('I sit down'); come2(); await over.page.waitForFunction(() => /"img":1/.test(JSON.stringify(JSON.parse(localStorage.getItem('goodstanding.save.v2')).log.slice(-2)))); answer(); await g.ready();
  now = await g.saved(); const stove = now.log.find((e) => /from the stove/.test(e.text));
  ok('nor does one that is finished in the other window while this one is already writing on make two of it', (await held(g)).length === 1 && moves(now).endsWith('on,in,down') && stove.img === 1, [(await held(g)).map(moves), moves(now), stove]);
  await page.waitForSelector('.plate[data-id="' + stove.id + '"] img[src^="blob:"]'); await look(over, true); await over.page.waitForFunction(() => /I sit down/.test(document.querySelector('#view-story').textContent));
  await over.tab('more'); await over.page.click('#wipeAsk'); await over.page.click('#wipeYes'); await titled(over); ok('and one that is erased with both open is gone', !/gtest/.test(J([await g.page.evaluate(() => localStorage.getItem('goodstanding.save.v2'))].concat(await held(g)))), await held(g));
  /* Both write at the very same instant, each without having seen the other. Chrome lets the later text stand, so the other window has to notice */
  await g.ctx.close(); g = await world.open({ save: life('gtest', 'Dov Harrow') }); page = g.page; await g.resume(); const twin = await world.open({ beside: g }), from = await g.saved(); await g.say('I look down');
  await twin.page.evaluate(([k, s]) => { s.log.push({ t: 'you', text: 'I look up' }, { t: 'gm', id: 900, text: 'A gull looks back.' }); Object.assign(s, { seq: 900, savedAt: Date.now(), hands: { wtwin1: 1 } }); localStorage.setItem(k, JSON.stringify(s)); }, ['goodstanding.save.v2', from]);
  await page.waitForFunction(() => /in two windows at once/.test(document.querySelector('#view-story').textContent)); now = await g.saved(); list = await held(g);
  ok('two windows that write at the same instant lose nothing either', moves(now) === 'back,up' && now.gid === 'gtest' && list.length === 1 && moves(list[0]) === 'back,down', [moves(now), list.map(moves)]);
  await twin.resume(); await twin.page.locator('#act').fill(''); await twin.say('I wave at it'); await look(g, true); ok('and each goes on by itself', moves(await g.saved()) === 'back,up,it' && (await held(g)).length === 1 && moves((await held(g))[0]) === 'back,down', [moves(await g.saved()), (await held(g)).map(moves)]);
  /* the same, but the later text is only an older one, put back by the other window for a reason of its own. That needs no second life */
  const older = await g.saved(); await twin.say('I whistle'); await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), ['goodstanding.save.v2', older]);
  await twin.page.waitForFunction(() => /I whistle/.test(localStorage.getItem('goodstanding.save.v2'))); await page.waitForTimeout(100); ok('nor does an older version that comes to stand over a newer one', moves(await g.saved()) === 'back,up,it,whistle' && (await held(g)).length === 1, [moves(await g.saved()), (await held(g)).map(moves)]);
  /* rewriting over there what was played here is not such a case */
  await open(g, 'Dov Harrow'); await g.say('I hum'); await twin.page.waitForFunction(() => /I hum/.test(document.querySelector('#view-story').textContent)); await twin.page.locator('#tools .tool', { hasText: 'Edit' }).click(); await twin.page.fill('#editText', 'The hum carries.'); await twin.page.click('.edit .primary');
  await page.waitForFunction(() => /The hum carries/.test(document.querySelector('#view-story').textContent)); ok('a reply that is rewritten in the other window is rewritten here as well', moves(await g.saved()) === 'back,up,it,whistle,hum' && (await held(g)).length === 1, [moves(await g.saved()), (await held(g)).map(moves)]);
  await g.ctx.close();

  /* The move that was written over is in this window alone, and it can be closed at any moment. So nothing makes it wait: not a picture that is
     still being drawn, and not that somebody is looking at the other window */
  for (const seen of [true, false]) {
    g = await world.open({ save: life('gonce', 'Dov Harrow', { settings: { tone: 'explicit', pics: 'all' } }) }); page = g.page; await g.resume(); const second = await world.open({ beside: g }), start = await g.saved(); await page.route(/\/image\//, () => { /* it never comes */ });
    queue = [gm('Riley waves from the roof.', { picture: { shot: 'Riley on the roof.', frame: 'wide' } })]; await g.say('I look down'); await look(g, seen);
    await second.page.evaluate(([k, s]) => { s.log.push({ t: 'you', text: 'I look up' }, { t: 'gm', id: 900, text: 'A gull looks back.' }); Object.assign(s, { seq: 900, savedAt: Date.now(), hands: { wtwin1: 1 } }); localStorage.setItem(k, JSON.stringify(s)); }, ['goodstanding.save.v2', start]);
    await second.page.waitForTimeout(400); list = (await held(second)).concat(await second.saved()).map(moves).sort(); ok(seen ? 'a move that was written over is kept at once, even while a picture is still being drawn' : 'and in a window nobody looks at', J(list) === J(['back,down', 'back,up']), list); await g.ctx.close();
  }

  /* Two windows that write at the same instant can leave two versions under one name, one in play and one on the shelf. Nobody sees the second one,
     but what only that one knows isn't written over */
  for (const [more, count] of [[{ wtwin1: 2 }, 2], [{}, 1]]) {
    g = await world.open({ save: life('gtwo', 'Dov Harrow', { hands: { wtwin1: 1 } }) }); page = g.page; const stray = life('gtwo', 'Dov Harrow', { hands: Object.assign({ wtwin1: 1 }, more) }); stray.log.push({ t: 'you', text: 'I look away' }, { t: 'gm', id: 900, text: 'A gull looks back.' });
    await put(g, [stray]); await g.resume(); await g.say('I look down'); await g.tab('more'); await page.click('#anotherBtn'); await begin(g, 'Second Try'); await g.ready(); list = (await held(g)).map(moves).sort();
    ok(count > 1 ? 'a version that another window left under the same name is kept as well' : 'unless it knows nothing new', J(list) === J(count > 1 ? ['back,away', 'back,down'] : ['back,down']), list); await g.ctx.close();
  }

  /* The disk takes its time over a picture, and just then the life splits off under a name of its own */
  g = await world.open({ save: life('gslow', 'Dov Harrow', { settings: { tone: 'explicit', pics: 'all' } }) }); page = g.page; await g.resume(); const near = await world.open({ beside: g }); await near.resume();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put, begin = IDBDatabase.prototype.transaction, set = Storage.prototype.setItem, there = new Set(); Object.assign(window, { __drawn: 0, __early: [] });
    /* listens before the page itself does */
    IDBDatabase.prototype.transaction = function (...a) { const t = begin.apply(this, a); t.names = []; t.addEventListener('complete', () => t.names.forEach((k) => there.add(k))); return t; };
    IDBObjectStore.prototype.put = function (v, k) { const r = put.call(this, v, k), s = this, hold = () => { if (!window.__go) s.get('nothing').onsuccess = hold; }; window.__drawn++; s.transaction.names.push(k); hold(); return r; };
    /* every life that is written down with a picture that isn't on the disk yet */
    Storage.prototype.setItem = function (k, v) { if (/"img":1/.test(v)) { const l = JSON.parse(v); l.log.forEach((e) => { if (e.img && !there.has(l.gid + ':' + e.id)) window.__early.push(l.gid + ':' + e.id); }); } return set.call(this, k, v); };
  });
  queue = [gm('Riley waves from the roof.', { picture: { shot: 'Riley on the roof.', frame: 'wide' } })]; await g.say('I look up'); await page.waitForFunction(() => window.__drawn > 0); await page.waitForTimeout(100);
  await near.page.waitForFunction(() => /I look up/.test(document.querySelector('#view-story').textContent)); await look(g, false); await near.say('I wave'); await g.say('I climb'); await page.evaluate(() => { window.__go = 1; });
  await page.waitForSelector('figure.plate img[src^="blob:"]'); await page.waitForTimeout(100); const early = await page.evaluate(() => window.__early); ok('no life says it has a picture before that is on the disk', !early.length, early);
  now = (await held(g)).concat(await g.saved()).find((s) => /climb$/.test(moves(s))); const roof = now.log.find((e) => /from the roof/.test(e.text)); ok('and it goes along into a life that splits off at that moment', now.gid !== 'gslow' && roof.img === 1 && (await pics(g)).indexOf(now.gid + ':' + roof.id) >= 0, [now.gid, roof, await pics(g)]);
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
