// What can happen to lives between two devices and one safe, and none of it may lose one: both play on from the same moment, one erases what the
// other still plays, a copy of the disk is put back, a login ends, a shelf is full. test/safe.test.js has the ordinary way.
const { start, run, gm, midgame, J } = require('./stand-in');
const { serve, moveIn, logIn, inside, says, look } = require('./address');
const fs = require('fs'), path = require('path');

run(async () => {
  /* the game master repeats what was done, so that two stories can go on at once */
  const world = await start({
    reply: (last) => { const did = /\[PLAYER\] (.*)/.exec(last), t = did ? did[1] : 'moved in'; return gm('So you did: ' + t + '. Snow falls.', Object.assign({ chronicle: 'You ' + t + '.' }, /picture/.test(t) ? { picture: { shot: 'Maya on the stairs, ' + t, frame: 'wide' } } : null)); },
    allowed: [/Failed to load resource/, /net::ERR/]
  });
  const { ok } = world, done = /^Everything is in your safe/;
  const life = (gid, name, extra) => { const s = midgame(Object.assign({ gid, savedAt: Date.now() - 864e5, settings: { tone: 'mature', pics: 'all' } }, extra)); s.pc = Object.assign({}, s.pc, { name }); return s; };
  const inBrowser = (g) => g.page.evaluate(() => { const all = {}; Object.keys(localStorage).filter((k) => /^goodstanding\.(life|save)\.v2/.test(k)).forEach((k) => { const s = JSON.parse(localStorage.getItem(k)); all[s.gid] = s.log.filter((e) => e.t === 'gm').pop().text; }); return all; });
  const ask = (g, at, how) => g.page.evaluate(([a, h]) => fetch(a, h).then((r) => r.json().catch(() => null)), [at, how]), list = (g) => ask(g, '/safe');
  const slip = (g, text) => g.page.locator('.life:visible', { hasText: text }), press = (g, t) => g.page.locator('#safeBox').getByRole('button', { name: t }).click();
  const title = async (g, name) => { await g.page.reload(); await inside(g); if (name) await g.page.waitForFunction((n) => document.querySelector('#contBtn').textContent === 'Continue as ' + n, name); };
  /* this device alone can't reach the safe any more */
  const cut = (g) => g.page.route(g.at + '/safe**', (r) => r.abort()), join = (g) => g.page.unroute(g.at + '/safe**');

  async function twoDevices() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gone1', 'Dov Harrow') }), words = await moveIn(phone), page = phone.page;
    await phone.resume(); await phone.say('take a picture'); await page.waitForSelector('figure.plate img[src^="blob:"]'); await says(phone, done);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume();
    ok('a life from before the safe moves in as it is', /You didn’t look/.test(await computer.story()) && /take a picture/.test(await computer.story()));
    fs.mkdirSync(home.dir + '/copy'); await home.stop(); ['safe.db', 'pictures.db'].forEach((f) => fs.copyFileSync(path.join(home.dir, f), path.join(home.dir, 'copy', f))); await home.go();

    // ---- both go on from the same moment ----
    await cut(phone); await phone.say('go up'); await phone.say('hide in the attic');
    await computer.say('go down'); await says(computer, done);
    await join(phone); await look(phone); await page.waitForFunction(() => /on two devices at once/.test(document.querySelector('#view-story').textContent)); await says(phone, done);
    let here = await inBrowser(phone); const mine = (await phone.saved()).gid;
    ok('when both have played on, both stay', J(Object.values(here).sort()) === J(['So you did: go down. Snow falls.', 'So you did: hide in the attic. Snow falls.']) && mine !== 'gone1', here);
    await phone.shot('safe-two-lives');
    let safe = await list(phone); const [drawn, other] = [mine, 'gone1'].map((id) => safe.lives.find((l) => l.id === id).pics), shared = Object.keys(drawn).filter((k) => drawn[k] === other[k]);
    ok('and the safe has both. The picture they share went up once, and what each drew afterwards is its own', safe.lives.length === 2 && J(shared) === '["3"]' && Object.keys(drawn).length > 1, safe.lives);
    await page.locator('#tools .tool', { hasText: 'Undo' }).click(); await says(phone, done);
    here = await inBrowser(phone); safe = await list(phone);
    ok('taking a move back doesn’t bring the old name back', (await phone.saved()).gid === mine && /go up/.test(here[mine]) && /go down/.test(here.gone1) && safe.lives.length === 2, here);
    await title(computer, 'Dov Harrow'); ok('the other device has both as well', J(Object.keys(await inBrowser(computer)).sort()) === J([mine, 'gone1'].sort()), await inBrowser(computer));
    await page.reload(); await phone.resume(); await phone.tab('more'); await slip(phone, 'Dov Harrow').locator('button', { hasText: 'Open' }).click(); await phone.ready(); await page.waitForSelector('figure.plate img[src^="blob:"]');
    ok('and the other life opens with its picture', /go down/.test(await phone.story()) && !/go up/.test(await phone.story()));

    // ---- a picture drawn again elsewhere ----
    await says(phone, done); await title(computer, 'Dov Harrow'); await computer.resume(); const one = (await computer.saved()).gid, tagOf = async () => (await list(computer)).lives.find((l) => l.id === one).pics[3], was = await tagOf();
    await computer.page.locator('.plate[data-id="3"] .pb', { hasText: 'Redo' }).click(); for (let i = 0; i < 60 && (await tagOf()) === was; i++) await computer.page.waitForTimeout(150);
    const fresh = await tagOf(), held = (g) => g.page.evaluate((id) => JSON.parse(localStorage.getItem('goodstanding.safe')).tags[id][3], one), before = await held(phone);
    await title(phone); if (one !== (await phone.saved()).gid) { await slip(phone, 'Dov Harrow').locator('button', { hasText: 'Open' }).click(); await phone.ready(); } else await phone.resume();
    await page.waitForSelector('.plate[data-id="3"] img[src^="blob:"]'); ok('a picture drawn again on one device is the new one on the other', fresh !== was && before === was && (await held(phone)) === fresh, [was, fresh, before]);

    // ---- a copy of the disk is put back ----
    await computer.page.goto('about:blank'); await phone.say('stay in bed'); await says(phone, done); const now = await phone.saved();
    await home.stop(); ['safe.db', 'safe.db-wal', 'safe.db-shm', 'pictures.db', 'pictures.db-wal', 'pictures.db-shm'].forEach((f) => fs.rmSync(path.join(home.dir, f), { force: true })); ['safe.db', 'pictures.db'].forEach((f) => fs.copyFileSync(path.join(home.dir, 'copy', f), path.join(home.dir, f))); await home.go();
    ok('the safe is back at an earlier day', (await list(phone)).lives.length === 1);
    await title(phone); await phone.resume(); await says(phone, done); safe = await list(phone); here = await inBrowser(phone);
    ok('and gets everything again from the phone, nothing doubled and nothing older than it was', safe.lives.length === 2 && Object.keys(here).length === 2 && here[now.gid] === 'So you did: stay in bed. Snow falls.' && safe.lives.every((l) => Object.keys(l.pics).length > 1), [safe.lives, here]);
    await home.stop(); home.clean();
  }

  async function comingAndGoing() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gkeep', 'Dov Harrow', { settings: { tone: 'mature', pics: 'off' } }) }), page = phone.page, words = await moveIn(phone);
    await page.evaluate((l) => l.forEach((s) => localStorage.setItem('goodstanding.life.v2.' + s.gid, JSON.stringify(s))), [life('gerase', 'Ana Petrov'), life('gmoved', 'Kit Marlow')]);
    await title(phone, 'Dov Harrow'); await phone.resume(); await says(phone, done);
    const computer = await world.open({ at, mouse: true }), desk = computer.page; await logIn(computer, words); await desk.waitForFunction(() => document.querySelectorAll('#shelfTitle .life').length === 2);
    ok('every life of the phone is on the computer, and the latest is the one to go on with', /Continue as/.test(await desk.textContent('#contBtn')) && (await slip(computer, 'Ana Petrov').count()) + (await slip(computer, 'Kit Marlow').count()) + (await slip(computer, 'Dov Harrow').count()) === 2, await desk.textContent('#shelfTitle'));

    // ---- erased on one device ----
    if (await slip(computer, 'Kit Marlow').count()) { await slip(computer, 'Kit Marlow').locator('button', { hasText: 'Open' }).click(); await computer.ready(); } else await computer.resume();
    await cut(computer); await computer.say('move on alone');
    await phone.tab('more');
    for (const n of ['Ana Petrov', 'Kit Marlow']) { await slip(phone, n).locator('button', { hasText: 'Delete' }).click(); ok('deleting says that it means every device', /on all your devices/.test(await slip(phone, n).textContent())); await slip(phone, n).locator('button', { hasText: 'Erase it' }).click(); }
    for (let i = 0; i < 40 && (await list(phone)).gone.length < 2; i++) await page.waitForTimeout(150);
    let safe = await list(phone); ok('what is erased goes from the safe', J(safe.gone.sort()) === J(['gerase', 'gmoved']) && J(safe.lives.map((l) => l.id)) === J(['gkeep']), safe);
    await join(computer); await look(computer); await desk.waitForFunction(() => /had moved on here/.test(document.querySelector('#view-story').textContent)); await says(computer, done);
    let here = await inBrowser(computer); safe = await list(computer);
    ok('and from the other device, unless it had moved on there', !here.gerase && !here.gmoved && Object.values(here).includes('So you did: move on alone. Snow falls.') && safe.lives.length === 2, [here, safe]);

    // ---- an earlier moment ----
    await phone.tab('story'); for (const t of ['wake up', 'break a vase']) { home.ahead += 90000; await phone.say(t); await says(phone, done); }
    await phone.tab('more'); await press(phone, 'Earlier moments'); await page.waitForSelector('.moments li'); await page.locator('#safeBox').scrollIntoViewIfNeeded(); await phone.shot('safe-moments');
    ok('the safe lists the earlier moments, each with its place and its last line', /Scene \d+ at the common room/.test(await page.textContent('.moments')) && /at \d\d:\d\d/.test(await page.textContent('.moments')), await page.textContent('.moments'));
    ok('no sideways overflow (moments)', !(await phone.overflow()));
    const oldest = page.locator('.moments li').last(); await oldest.locator('button').click(); await phone.ready(); await page.waitForFunction(() => /earlier moment, opened as a second life/.test(document.querySelector('#view-story').textContent));
    here = await inBrowser(phone); ok('one opens as a second life, and the first stays as it was', !/break a vase/.test(await phone.story()) && here.gkeep === 'So you did: break a vase. Snow falls.' && (await phone.saved()).gid !== 'gkeep', here);
    await says(phone, done);

    // ---- the login ends ----
    await desk.click('#tab-more'); await press(computer, 'Log out my other devices'); await desk.waitForFunction(() => /1 other device is logged out/.test(document.querySelector('#safeBox').textContent));
    await phone.say('sit down'); await page.waitForFunction(() => /You’re logged out, so your moves stay in this browser/.test(document.querySelector('#view-story').textContent)); await phone.shot('safe-logged-out');
    const alone = (await phone.saved()).gid; await page.locator('.safeline button', { hasText: 'Log in' }).click(); await logIn(phone, words); await phone.resume(); await says(phone, done);
    ok('logged out from elsewhere the phone plays on, and after the next login its moves go up', /sit down/.test(await phone.story()) && (await list(phone)).lives.some((l) => l.id === alone && l.n > 1), (await list(phone)).lives);

    // ---- a file ----
    await phone.tab('more'); const lives = (await list(phone)).lives.length;
    await page.setInputFiles('#saveFile', { name: 'dov.json', mimeType: 'application/json', buffer: Buffer.from(J(life('gmoved', 'Kit Marlow'))) }); await phone.ready(); await says(phone, done);
    ok('a file of an erased life opens as a new one, and takes nobody’s place', (await phone.saved()).gid !== 'gmoved' && (await phone.saved()).pc.name === 'Kit Marlow' && (await list(phone)).lives.length === lives + 1);

    // ---- a full shelf ----
    await desk.evaluate((l) => l.forEach((s) => localStorage.setItem('goodstanding.life.v2.' + s.gid, JSON.stringify(s))), Array.from({ length: 6 }, (x, i) => life('gx' + i, 'Extra ' + i))); await title(computer); await computer.resume(); await says(computer, done);
    await title(phone); const n = Object.keys(await inBrowser(phone)).length; safe = await list(phone);
    ok('what a browser has no room for waits in the safe, and the title says so', n === 9 && safe.lives.length > 9 && /more (life is|lives are) in your safe/.test(await page.textContent('#safeTitle')), [n, safe.lives.length, await page.textContent('#safeTitle')]);

    // ---- the way out ----
    await phone.resume(); await phone.tab('more'); await press(phone, /^Log out$/); await page.locator('#safeBox').scrollIntoViewIfNeeded(); await phone.shot('safe-log-out'); await press(phone, 'keep it here'); await page.waitForURL(at + '/door');
    const left = await page.evaluate(async () => ({ lives: Object.keys(localStorage).filter((k) => /\.(life|save)\.v2/.test(k)).length, copies: (await caches.keys()).length, key: await new Promise((yes) => { const r = indexedDB.open('goodstanding.safe', 1); r.onsuccess = () => { const q = r.result.transaction('keys').objectStore('keys').getAllKeys(); q.onsuccess = () => { r.result.close(); yes(q.result.length); }; }; }) }));
    ok('logging out takes the key and the copy of the page away, and leaves the lives', left.lives === 9 && !left.copies && !left.key && (await page.evaluate(() => fetch('/safe').then((r) => r.status))) === 401, left);
    await logIn(phone, words); await phone.resume(); await says(phone, done); await phone.tab('more'); await press(phone, /^Log out$/); await press(phone, 'remove it'); await page.waitForURL(at + '/door');
    const none = await page.evaluate(async () => ({ held: Object.keys(localStorage), pics: await new Promise((yes) => { const r = indexedDB.open('goodstanding', 1); r.onsuccess = () => { const q = r.result.transaction('pics').objectStore('pics').getAllKeys(); q.onsuccess = () => { r.result.close(); yes(q.result.length); }; }; }) }));
    ok('or takes them along too, once they are all in the safe', !none.held.length && !none.pics && (await list(computer)).lives.length === safe.lives.length, none);
    await home.stop(); home.clean();
  }
  await Promise.all([twoDevices(), comingAndGoing()]);
  await world.finish();
});
