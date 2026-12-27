// What can happen to lives between two devices and one safe, and none of it may lose one: both play on from the same moment, one erases what the
// other still plays, a copy of the disk is put back, a login ends, a shelf or the safe itself is full. test/safe.test.js has the ordinary way.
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
  const limit = async (g, t) => { await g.tab('more'); await g.page.click('#wantsBtn'); await g.page.fill('#wsNeverOwn', t); await g.page.click('#wsDone'); await g.tab('story'); }, limits = (g) => g.page.evaluate(() => (JSON.parse(localStorage.getItem('goodstanding.wants')) || {}).neverOwn);
  const until = async (g, test) => { for (let i = 0; i < 80; i++) { if (await test()) return true; await g.page.waitForTimeout(125); } return false; };
  /* a copy of the server's disk, and putting it back, as Railway's backups do */
  const disk = ['safe.db', 'pictures.db'], copyDisk = async (home) => { fs.mkdirSync(home.dir + '/copy'); await home.stop(); disk.forEach((f) => fs.copyFileSync(path.join(home.dir, f), path.join(home.dir, 'copy', f))); await home.go(); };
  const putBack = async (home) => { await home.stop(); disk.forEach((f) => { ['', '-wal', '-shm'].forEach((end) => fs.rmSync(path.join(home.dir, f + end), { force: true })); fs.copyFileSync(path.join(home.dir, 'copy', f), path.join(home.dir, f)); }); await home.go(); };
  /* this device alone can't reach the safe any more */
  const cut = (g) => g.page.route(g.at + '/safe**', (r) => r.abort()), join = (g) => g.page.unroute(g.at + '/safe**');

  async function twoDevices() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gone1', 'Dov Harrow') }), words = await moveIn(phone), page = phone.page;
    await phone.resume(); await phone.say('take a picture'); await page.waitForSelector('figure.plate img[src^="blob:"]'); await says(phone, done);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume();
    ok('a life from before the safe moves in as it is', /You didn’t look/.test(await computer.story()) && /take a picture/.test(await computer.story()));
    await copyDisk(home);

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
    await computer.page.goto('about:blank'); await limit(phone, 'marzipan'); await phone.say('stay in bed'); await says(phone, done); const now = await phone.saved();
    await putBack(home);
    ok('the safe is back at an earlier day', (await list(phone)).lives.length === 1);
    await title(phone); await phone.resume(); await says(phone, done); safe = await list(phone); here = await inBrowser(phone);
    ok('and gets everything again from the phone, nothing doubled and nothing older than it was', safe.lives.length === 2 && Object.keys(here).length === 2 && here[now.gid] === 'So you did: stay in bed. Snow falls.' && safe.lives.every((l) => Object.keys(l.pics).length > 1), [safe.lives, here]);
    ok('a limit set since then stays, and isn’t taken back by the older copy', (await limits(phone)) === 'marzipan', await limits(phone));
    await computer.page.goto(at + '/'); await inside(computer); ok('and the other device hears of it again', await until(computer, async () => (await limits(computer)) === 'marzipan'), await limits(computer));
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
    /* its pictures take a while to copy on this phone, and meanwhile the story goes on */
    await page.evaluate(() => { const real = IDBObjectStore.prototype.openCursor; IDBObjectStore.prototype.openCursor = function (...a) { IDBObjectStore.prototype.openCursor = real; window.__held = 1; const on = () => { if (window.__held) this.get('none').onsuccess = on; }; on(); return real.apply(this, a); }; });
    const oldest = page.locator('.moments li').last(); await oldest.locator('button').click(); await page.waitForFunction(() => window.__held); await phone.tab('story'); await phone.say('sweep it up'); await page.evaluate(() => { window.__held = 0; });
    await page.waitForFunction(() => /earlier moment, opened as a second life/.test(document.querySelector('#view-story').textContent)); await phone.ready();
    here = await inBrowser(phone); ok('one opens as a second life, and the first stays as it was, with what was played until then', !/break a vase|sweep it up/.test(await phone.story()) && here.gkeep === 'So you did: sweep it up. Snow falls.' && (await phone.saved()).gid !== 'gkeep', here);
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

  /* an erase that reaches the safe late, or is overtaken on its way there */
  async function erasedTooSoon() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gkeep', 'Dov Harrow', { settings: { tone: 'mature', pics: 'off' } }) }), page = phone.page, words = await moveIn(phone);
    await page.evaluate((s) => localStorage.setItem('goodstanding.life.v2.' + s.gid, JSON.stringify(s)), life('gana', 'Ana Petrov', { settings: { tone: 'mature', pics: 'off' } })); await title(phone, 'Dov Harrow'); await phone.resume(); await says(phone, done);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); if (await slip(computer, 'Ana Petrov').count()) { await slip(computer, 'Ana Petrov').locator('button', { hasText: 'Open' }).click(); await computer.ready(); } else await computer.resume(); await says(computer, done);
    const erase = async () => { await phone.tab('more'); await slip(phone, 'Ana Petrov').locator('button', { hasText: 'Delete' }).click(); await slip(phone, 'Ana Petrov').locator('button', { hasText: 'Erase it' }).click(); };
    const back = (what) => until(phone, async () => (await inBrowser(phone)).gana === 'So you did: ' + what + '. Snow falls.');

    await cut(phone); await erase(); await computer.say('leave a note'); await says(computer, done); await join(phone); await look(phone);
    ok('an erase that reaches the safe late doesn’t take what was played somewhere else since', await back('leave a note'), [await inBrowser(phone), await list(phone)]);
    await says(phone, done); ok('it comes back, and the page says why', !(await list(phone)).gone.length && /Ana Petrov’s life had gone further on another device/.test(await page.textContent('#livesNote')), await page.textContent('#livesNote'));

    /* the other device is faster by a moment: the safe itself has to notice */
    await page.route(at + '/safe/life/**', async (r) => { if (r.request().method() === 'DELETE') { await page.unroute(at + '/safe/life/**'); await computer.say('lock the door'); await says(computer, done); } await r.continue(); });
    await erase(); ok('nor does one that is overtaken on its way', await back('lock the door') && !(await list(phone)).gone.length, [await inBrowser(phone), await list(phone)]);
    await says(phone, done); await erase(); ok('and once nothing newer is there, it goes', await until(phone, async () => (await list(phone)).gone.join() === 'gana'), await list(phone));
    await look(computer); await computer.page.waitForSelector('#title:not([hidden])'); ok('on the other device too', /You erased Ana Petrov’s life on another device/.test(await computer.page.textContent('#title')) && J(Object.keys(await inBrowser(computer))) === '["gkeep"]', await inBrowser(computer));
    await home.stop(); home.clean();
  }

  /* a life so old that it no longer remembers every version it came from, and a safe that goes back to an earlier day */
  async function longAgo() {
    const line = Array.from({ length: 300 }, (x, i) => 'long-ago-' + i), home = await serve(), at = home.at, phone = await world.open({ at, save: life('glong', 'Dov Harrow', { settings: { tone: 'mature', pics: 'off' }, kept: { n: 0, tag: '', print: '', from: line } }) }), words = await moveIn(phone);
    await phone.resume(); await limit(phone, 'marzipan'); await says(phone, done);
    const computer = await world.open({ at, mouse: true }), close = (g) => g.page.goto('about:blank'), open = async (g) => { await g.page.goto(at + '/'); await inside(g); await g.resume(); await says(g, done); }; await logIn(computer, words); await computer.resume(); await says(computer, done); await close(computer);
    await phone.say('wait a day'); await says(phone, done); await phone.page.goto(at + '/health');
    await phone.page.evaluate((l) => { const k = 'goodstanding.save.v2', s = JSON.parse(localStorage.getItem(k)); s.kept.from = l; localStorage.setItem(k, JSON.stringify(s)); }, line); await open(phone); await phone.say('wait another'); await says(phone, done);
    await open(computer); ok('a device that has slept for hundreds of moves catches up, and there aren’t two of it', J(await inBrowser(computer)) === J({ glong: 'So you did: wait another. Snow falls.' }) && (await list(computer)).lives.length === 1, [await inBrowser(computer), (await list(computer)).lives]);

    await close(computer); await copyDisk(home); await phone.say('go up'); await phone.say('hide in the attic'); await limit(phone, 'marzipan, wasps'); await says(phone, done); await close(phone); await putBack(home);
    await open(computer); for (const t of ['go down', 'find the cellar', 'light a match']) { await computer.say(t); await says(computer, done); } await limit(computer, 'marzipan, clowns'); await says(computer, done);
    await open(phone); const both = Object.values(await inBrowser(phone)).sort();
    ok('after a copy was put back, what one device played before and the other after it both stay', J(both) === J(['So you did: hide in the attic. Snow falls.', 'So you did: light a match. Snow falls.']) && (await list(phone)).lives.length === 2, [both, (await list(phone)).lives]);
    let all; ok('and so do the limits of both', await until(phone, async () => { await look(computer); await look(phone); all = [await limits(phone), await limits(computer)]; return all.every((t) => ['marzipan', 'wasps', 'clowns'].every((w) => t.includes(w))); }), all);
    await home.stop(); home.clean();
  }
  /* a picture takes its time, and the phone is put away meanwhile. Nobody has played there since, so there is nothing to split */
  async function lateArrivals() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('glate', 'Dov Harrow') }), page = phone.page, words = await moveIn(phone); await phone.resume(); await says(phone, done);
    let come; const held = new Promise((ok) => { come = ok; }), has = async (g) => { const e = (await g.saved()).log.find((x) => /take a picture/.test(x.text) && x.t === 'gm'); return !!e.img && (await g.page.locator('.plate[data-id="' + e.id + '"] img[src^="blob:"]').count()) === 1; };
    await page.route(/\/image\//, async (r) => { await held; await r.fallback(); }); await phone.say('take a picture'); await says(phone, done);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume(); await computer.say('go to bed'); await says(computer, done);
    await cut(phone); come(); await page.waitForSelector('figure.plate img[src^="blob:"]'); await join(phone); await look(phone); await page.waitForFunction(() => /has caught up/.test(document.querySelector('#view-story').textContent)); await says(phone, done);
    ok('a picture that is finished after the story went on elsewhere doesn’t make two lives of it', J(await inBrowser(phone)) === J({ glate: 'So you did: go to bed. Snow falls.' }) && (await list(phone)).lives.length === 1, [await inBrowser(phone), (await list(phone)).lives]);
    ok('it comes along into the newer one', await until(phone, () => has(phone)), (await phone.saved()).log);
    ok('and on to the other device', !(await has(computer)) && await until(computer, async () => { await look(computer); return has(computer); }), (await computer.saved()).log);

    /* the other way round: the computer already goes on while the phone is still drawing its last picture */
    let come3; const held3 = new Promise((ok) => { come3 = ok; }); await page.unroute(/\/image\//); await page.route(/\/image\//, async (r) => { await held3; await r.fallback(); }); await phone.say('take a third picture'); await says(phone, done);
    await look(computer); await computer.page.waitForFunction(() => /third picture/.test(document.querySelector('#view-story').textContent)); await says(computer, done); await cut(computer); await computer.say('sleep in');
    come3(); await until(phone, async () => (await phone.saved()).log.some((e) => /third picture/.test(e.text) && e.img)); await says(phone, done); await until(phone, async () => (await list(phone)).lives[0].tag === (await phone.saved()).kept.tag); await join(computer); await look(computer); await says(computer, done);
    const third = async (g) => { const e = (await g.saved()).log.find((x) => /third picture/.test(x.text) && x.t === 'gm'); return !!e.img && (await g.page.locator('.plate[data-id="' + e.id + '"] img[src^="blob:"]').count()) === 1; };
    ok('nor does one that is finished after another device has already gone on', J(await inBrowser(computer)) === J({ glate: 'So you did: sleep in. Snow falls.' }) && (await list(phone)).lives.length === 1, [await inBrowser(computer), (await list(phone)).lives]);
    ok('and that one shows there too', await until(computer, () => third(computer)), (await computer.saved()).log.map((e) => [e.text, e.img]));
    await look(phone); await page.waitForFunction(() => /sleep in/.test(document.querySelector('#view-story').textContent)); ok('the first one catches up, with its own picture', J(await inBrowser(phone)) === J({ glate: 'So you did: sleep in. Snow falls.' }) && await until(phone, () => third(phone)), await inBrowser(phone));

    /* the same with a life that is erased elsewhere: a picture alone doesn't bring it back */
    let come2; const held2 = new Promise((ok) => { come2 = ok; }); await page.unroute(/\/image\//); await page.route(/\/image\//, async (r) => { await held2; await r.fallback(); });
    await phone.say('take another picture'); await says(phone, done); await look(computer); await says(computer, done); await computer.tab('more'); await computer.page.click('#wipeAsk'); await computer.page.click('#wipeYes'); await until(computer, async () => (await list(computer)).gone.length === 1);
    await cut(phone); come2(); await until(phone, async () => (await phone.saved()).log.some((e) => /another picture/.test(e.text) && e.img)); await join(phone); await look(phone); await page.waitForSelector('#title:not([hidden])');
    ok('nor does one bring back a life that was erased elsewhere', !Object.keys(await inBrowser(phone)).length && !(await list(phone)).lives.length, [await inBrowser(phone), (await list(phone)).lives]);
    await home.stop(); home.clean();
  }

  /* A picture is finished in one of two windows. The other one takes it over quietly, and then there is nothing left to send, however often either is
     looked at */
  async function takingTurns() {
    const home = await serve(), at = home.at, app = await world.open({ at, save: life('gturn', 'Dov Harrow') }); await moveIn(app); await app.resume(); await says(app, done);
    const tab = await world.open({ beside: app }), n = async () => (await list(app)).lives[0].n, turn = async (g) => { await Promise.all([g.page.waitForResponse((r) => r.url() === at + '/safe'), look(g)]); await g.page.waitForTimeout(150); await says(g, done); };
    await inside(tab); await tab.resume(); await says(tab, done); let come; const held = new Promise((ok) => { come = ok; }); await app.page.route(/\/image\//, async (r) => { await held; await r.fallback(); });
    await app.say('take a picture'); await says(app, done); await tab.page.waitForFunction(() => /take a picture/.test(document.querySelector('#view-story').textContent)); come(); for (const g of [app, tab]) await g.page.waitForSelector('figure.plate img[src^="blob:"]'); await says(app, done);
    const was = await n(), seen = []; for (const g of [tab, app, tab, app]) { await turn(g); seen.push(await n(), (await g.saved()).log.filter((e) => e.img).length); }
    ok('two windows never take turns in sending the same life', J(seen) === J([was, 1, was, 1, was, 1, was, 1]), [was, seen]);
    await home.stop(); home.clean();
  }

  /* The story reached the other device before its picture did. Then both go on, and the one that gets a new name has never had that picture */
  async function pictureToCome() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gowed', 'Dov Harrow') }), words = await moveIn(phone); await phone.resume(); await says(phone, done);
    const pics = async () => (await list(phone)).lives.map((l) => l.pics[3] || '');
    await phone.page.route(at + '/safe/pic/**', (r) => r.abort()); await phone.say('take a picture'); await says(phone, /doesn’t answer/);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume(); await cut(computer); await computer.say('go down');
    await Promise.all([phone.page.waitForResponse((r) => r.request().method() === 'PUT' && /life\/gowed$/.test(r.url())), phone.say('go up')]);
    await join(computer); await look(computer); await computer.page.waitForFunction(() => /on two devices at once/.test(document.querySelector('#view-story').textContent)); await until(computer, async () => (await list(computer)).lives.length === 2); const before = await pics();
    await phone.page.unroute(at + '/safe/pic/**'); await look(phone); await until(phone, async () => (await pics()).some(Boolean)); await until(computer, async () => { await look(computer); return (await pics()).every(Boolean); });
    const after = await pics(); await title(computer); await computer.resume(); await computer.page.waitForSelector('.plate[data-id="3"] img[src^="blob:"]', { timeout: 5000 }).catch(() => { /* said below */ });
    ok('a picture that was still on its way when a life split off is found for both', J(before) === '["",""]' && !!after[0] && after[0] === after[1] && (await computer.saved()).gid !== 'gowed' && (await computer.page.locator('.plate[data-id="3"] img[src^="blob:"]').count()) === 1, [before, after, (await computer.saved()).gid]);
    await home.stop(); home.clean();
  }

  /* The other way round: the device that drew it gets the new name before it could send the picture. The life that keeps the old one shows it too */
  async function pictureLeftBehind() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gleft', 'Dov Harrow') }), words = await moveIn(phone); await phone.resume(); await says(phone, done);
    await phone.page.route(at + '/safe/pic/**', (r) => r.abort()); await phone.say('take a picture'); await phone.page.waitForSelector('.plate[data-id="3"] img[src^="blob:"]'); await until(phone, async () => (await phone.saved()).log.some((e) => e.img)); await look(phone); await says(phone, /doesn’t answer/);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume(); await cut(phone); await computer.say('go down'); await until(computer, async () => !!(await list(computer)).lives[0].pics[4]); const theirs = (await list(computer)).lives[0].pics[4];
    await phone.say('go up'); await phone.say('take another picture'); await phone.page.unroute(at + '/safe/pic/**'); await join(phone); await look(phone); await until(phone, async () => { const l = (await list(phone)).lives; return l.length === 2 && l.every((x) => x.pics[3]); }); await says(phone, done);
    const safe = (await list(phone)).lives, old = safe.find((l) => l.id === 'gleft'), other = safe.find((l) => l.id !== 'gleft'); await look(computer); await computer.page.waitForSelector('.plate[data-id="3"] img[src^="blob:"]', { timeout: 5000 }).catch(() => { /* said below */ });
    ok('a picture from before a life split off goes up for both, and those from after it only for their own', !!old.pics[3] && !!other.pics[3] && !!theirs && old.pics[4] === theirs && !old.pics[5] && !!other.pics[5] && (await computer.page.locator('.plate[data-id="3"] img[src^="blob:"]').count()) === 1, safe);
    await home.stop(); home.clean();
  }

  /* A life gets its new name at the very instant at which another window, closed right after, writes a move under the old one. That move stays, and so
     does the picture that isn't in the safe yet */
  async function atThatInstant(playing) {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('ginst', 'Dov Harrow') }), words = await moveIn(phone); await phone.resume(); await says(phone, done);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume(); await cut(computer); await computer.say('take a picture'); await computer.page.waitForSelector('.plate[data-id="3"] img[src^="blob:"]');
    await phone.say('go up'); await says(phone, done); if (!playing) await title(computer);
    await computer.page.evaluate(() => {
      const desk = 'goodstanding.save.v2', put = Storage.prototype.setItem, s = JSON.parse(localStorage.getItem(desk)); s.log.push({ t: 'you', text: 'I whistle' }, { t: 'gm', id: 900, text: 'Somebody whistles back.' });
      Object.assign(s, { seq: 900, savedAt: Date.now() + 1000 }); s.hands.wtwin1 = 1; window.wrote = 0;
      Storage.prototype.setItem = function (k, v) { put.call(this, k, v); if (k === desk && JSON.parse(v).gid !== s.gid) { Storage.prototype.setItem = put; put.call(this, desk, JSON.stringify(s)); window.wrote++; } };
    });
    await join(computer); await look(computer); await until(computer, async () => { const l = (await list(computer)).lives, mine = l.find((x) => x.id !== 'ginst'); return l.length > 1 && !!mine.pics[3]; }); if (playing) await says(computer, done);
    const here = await inBrowser(computer), safe = (await list(computer)).lives, mine = safe.find((l) => l.id !== 'ginst') || { pics: {} };
    ok('a move that another window makes at the instant its life gets a new name stays, with its picture' + (playing ? ', on the page as well' : ''), (await computer.page.evaluate(() => window.wrote)) === 1 && safe.length === 2 && J([here.ginst, here[mine.id]]) === J(['So you did: go up. Snow falls.', 'Somebody whistles back.']) && Object.keys(here).length === 2 && !!mine.pics[3] && (!playing || /Somebody whistles back/.test(await computer.story())), [here, safe]);
    await home.stop(); home.clean();
  }
  /* The safe itself has no room left: first for pictures, while the moves still get in, and then for those as well. The page says which of the two it
     is, what was played stays here, and once a life is deleted everything goes up by itself */
  async function fullSafe() {
    const room = { all: 1e9, free: 1e9 }, home = await serve({ disk: () => room }), at = home.at, phone = await world.open({ at, save: life('groom', 'Dov Harrow') }), page = phone.page; await moveIn(phone); await phone.resume(); await says(phone, done);
    await page.evaluate((s) => localStorage.setItem('goodstanding.life.v2.gdone', JSON.stringify(s)), life('gdone', 'Kit Marlow')); await title(phone); await phone.resume(); await says(phone, done);
    const tag = (what) => page.waitForFunction((re) => new RegExp(re).test((document.querySelector('#safeBox .keytag') || {}).textContent || ''), what.source, { timeout: 8000 }).then(() => true, () => false), told = async () => [await page.textContent('#safeBox .keytag'), await phone.story()], mine = async () => (await list(phone)).lives.find((l) => l.id === 'groom');
    const n = (await mine()).n; room.free = 5e7; await phone.say('take a picture'); await page.waitForSelector('.plate[data-id="3"] img[src^="blob:"]'); await until(phone, async () => (await mine()).n > n);
    ok('when the safe has no room for pictures any more, the moves still go up, and the page says just that', await tag(/^Your safe is full.*Your moves still reach it, but 1 picture is only in this browser/) && /but new pictures stay in this browser/.test(await phone.story()) && !(await mine()).pics[3], [await told(), await mine()]);
    await phone.tab('more'); await page.locator('#safeBox').scrollIntoViewIfNeeded(); await phone.shot('safe-full'); await phone.tab('story'); room.free = 1e7; const then = (await mine()).n; await phone.say('go up');
    ok('when even the moves don’t fit, it says that', await tag(/^Your safe is full.*Your latest moves are only in this browser/) && /so your latest moves are only in this browser/.test(await phone.story()) && (await mine()).n === then, [await told(), then, await mine()]);
    room.free = 1e9; await phone.tab('more'); await slip(phone, 'Kit Marlow').locator('button', { hasText: 'Delete' }).click(); await slip(phone, 'Kit Marlow').locator('button', { hasText: 'Erase it' }).click(); await says(phone, done);
    ok('and once a life is deleted, all of it goes up by itself', !!(await mine()).pics[3] && (await mine()).n > then && J((await list(phone)).lives.map((l) => l.id)) === '["groom"]', (await list(phone)).lives);
    await home.stop(); home.clean();
  }

  await Promise.all([twoDevices(), comingAndGoing(), erasedTooSoon(), longAgo(), lateArrivals(), takingTurns(), pictureToCome(), pictureLeftBehind(), atThatInstant(false), atThatInstant(true), fullSafe()]);
  await world.finish();
});
