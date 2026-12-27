// The safe when things go wrong on the way to it: an answer that never comes back, a browser without room, limits changed in two places, a page
// that is out of date. And what it may never get in the way of: Cut away and the quick hide. test/safe.test.js has the ordinary way.
const { start, run, gm, midgame, J } = require('./stand-in');
const { serve, moveIn, logIn, inside, says, look } = require('./address');
const fs = require('fs'), path = require('path'), os = require('os');

run(async () => {
  const world = await start({
    reply: (last) => { const did = /\[PLAYER\] (.*)/.exec(last), t = did ? did[1] : 'moved in'; return gm('So you did: ' + t + '. Snow falls.', { chronicle: 'You ' + t + '.' }); },
    allowed: [/Failed to load resource/, /net::ERR/]
  });
  const { ok } = world, done = /^Everything is in your safe/;
  const life = (gid, name, extra) => { const s = midgame(Object.assign({ gid, savedAt: Date.now() - 864e5, settings: { tone: 'mature', pics: 'off' } }, extra)); s.pc = Object.assign({}, s.pc, { name }); return s; };
  const inBrowser = (g) => g.page.evaluate(() => { const all = {}; Object.keys(localStorage).filter((k) => /^goodstanding\.(life|save)\.v2/.test(k)).forEach((k) => { const s = JSON.parse(localStorage.getItem(k)); all[s.gid] = s.log.filter((e) => e.t === 'gm').pop().text; }); return all; });
  const list = (g) => g.page.evaluate(() => fetch('/safe').then((r) => r.json())), head = async (g, gid) => (await list(g)).lives.find((l) => l.id === gid) || {};
  const until = async (g, test) => { for (let i = 0; i < 80; i++) { if (await test()) return true; await g.page.waitForTimeout(125); } return false; };
  /* what is sent arrives, and the page never hears of it: a phone that is locked just then */
  const deaf = (g) => g.page.route(g.at + '/safe/life/**', async (r) => { if (r.request().method() !== 'PUT') { await r.continue(); return; } await r.fetch(); await r.abort(); }), hear = (g) => g.page.unroute(g.at + '/safe/life/**');

  async function lostWords() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('glost', 'Dov Harrow') }), page = phone.page, words = await moveIn(phone); await phone.resume(); await says(phone, done);
    const from = (await head(phone, 'glost')).n;
    await deaf(phone); await phone.say('open the window'); await until(phone, async () => (await head(phone, 'glost')).n === from + 1); await says(phone, /doesn’t answer/);
    await hear(phone); await look(phone); await says(phone, done);
    ok('an upload whose answer got lost isn’t sent again', (await head(phone, 'glost')).n === from + 1 && J(Object.keys(await inBrowser(phone))) === '["glost"]', await list(phone));
    await deaf(phone); await phone.say('close the window'); await until(phone, async () => (await head(phone, 'glost')).n === from + 2); await hear(phone); await phone.say('light a candle'); await says(phone, done);
    ok('whoever plays on meanwhile stays in the same life', (await head(phone, 'glost')).n === from + 3 && (await list(phone)).lives.length === 1, await list(phone));

    // ---- the answer gets lost, and the next move is made on the other device ----
    await deaf(phone); await phone.say('blow it out'); await until(phone, async () => (await head(phone, 'glost')).n === from + 4); await hear(phone);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume(); await computer.say('look for matches'); await says(computer, done);
    await look(phone); await page.waitForFunction(() => /has caught up/.test(document.querySelector('#view-story').textContent)); await says(phone, done);
    ok('the phone follows the computer, and there aren’t two of it', J(await inBrowser(phone)) === J({ glost: 'So you did: look for matches. Snow falls.' }) && (await list(phone)).lives.length === 1, [await inBrowser(phone), await list(phone)]);
    const inView = () => page.evaluate(() => { const n = document.querySelector('#tools [role="status"]').getBoundingClientRect(), v = document.querySelector('#view-story').getBoundingClientRect(); return n.top >= v.top && n.bottom <= v.bottom; });
    ok('and the word about it is in view', await inView());

    // ---- a browser without any room ----
    await page.evaluate(() => { let s = 'x'.repeat(1 << 20), i = 0; while (s) { try { localStorage.setItem('filler' + i, s); i++; } catch (e) { s = s.slice(0, s.length >> 1); } } });
    await phone.say('strike a match'); await phone.say('burn a finger'); const n = (await head(phone, 'glost')).n;
    ok('a browser without room says so', /no room left/.test(await phone.story()) && /match/.test((await inBrowser(phone)).glost), await inBrowser(phone));
    await until(phone, async () => (await head(phone, 'glost')).n > n); await page.waitForTimeout(400); await page.reload(); await inside(phone); await phone.resume();
    ok('the safe has what the browser couldn’t keep, and the page goes on from there', /burn a finger/.test(await phone.story()) && (await list(phone)).lives.length === 1, [await phone.story(), await list(phone)]);
    await page.evaluate(() => Object.keys(localStorage).filter((k) => /^filler/.test(k)).forEach((k) => localStorage.removeItem(k))); await phone.say('run cold water'); await says(phone, done);
    ok('with room again it is one life, here and there', J(await inBrowser(phone)) === J({ glost: 'So you did: run cold water. Snow falls.' }) && (await list(phone)).lives.length === 1, await inBrowser(phone));

    // ---- erased elsewhere while it is open here ----
    await look(computer); await says(computer, done); await computer.tab('more'); await computer.page.click('#wipeAsk');
    ok('abandoning says that it means every device', /here, in your safe and on your other devices/.test(await computer.page.textContent('#wipeConfirm')), await computer.page.textContent('#wipeConfirm'));
    await computer.page.click('#wipeYes'); await until(phone, async () => (await list(phone)).gone.length === 1); await look(phone); await page.waitForSelector('#title:not([hidden])');
    ok('a life erased elsewhere closes here, and the title says why', /You erased Dov Harrow’s life on another device/.test(await page.textContent('#title')) && !Object.keys(await inBrowser(phone)).length, await page.textContent('#shelfTitle'));
    ok('in view, too', await page.evaluate(() => { const r = document.querySelector('#shelfTitle [role="alert"]').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }));
    await phone.shot('safe-erased'); await home.stop(); home.clean();
  }

  async function neverInTheWay() {
    const home = await serve(), at = home.at, near = { scene: { who: 'm1', beats: 2 }, contacts: [{ id: 'm1', name: 'Maya Serrano', cast: 'maya', trust: 8, pull: 8 }] };
    const phone = await world.open({ at, save: life('gnear', 'Dov Harrow', near), wants: { set: true, likes: [], own: '', never: [], neverOwn: 'marzipan' } }), page = phone.page, words = await moveIn(phone); await phone.resume();
    ok('the private scene is open', await page.evaluate(() => !document.querySelector('#leave').hidden && /Cut away/.test(document.querySelector('#leave').textContent)));
    /* the server takes its time, so that a page that waited for it would be caught waiting */
    await page.route(at + '/safe', async (r) => { await new Promise((k) => setTimeout(k, 1500)); await r.continue(); });
    await look(phone); ok('coming back to a private scene never locks Cut away', await page.evaluate(() => !document.querySelector('#play').inert));
    await page.locator('#leave button', { hasText: 'Cut away' }).click(); await phone.ready(); await page.waitForFunction(() => !document.querySelector('.closer .scene') && !/Cut away/.test(document.querySelector('#leave').textContent));
    await look(phone); ok('anywhere else the page waits a moment for the safe', await page.evaluate(() => document.querySelector('#play').inert)); await page.waitForFunction(() => !document.querySelector('#play').inert);
    await page.unroute(at + '/safe'); await says(phone, done);

    // ---- limits changed in two places ----
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); const limit = async (g, t) => { await g.page.click('#wantsBtn'); await g.page.fill('#wsNeverOwn', t); await g.page.click('#wsDone'); }, own = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.wants')).neverOwn);
    ok('the limits come along to another device', (await own(computer)) === 'marzipan');
    await computer.resume(); await computer.page.route(at + '/safe', (r) => r.abort()); await computer.tab('more'); await limit(computer, 'marzipan, clowns');
    await phone.tab('more'); await limit(phone, 'marzipan, wasps'); await computer.page.unroute(at + '/safe');
    let both; const added = await until(phone, async () => { await look(computer); await look(phone); both = [await own(computer), await own(phone)]; return both.every((t) => ['marzipan', 'clowns', 'wasps'].every((w) => t.includes(w))); });
    ok('limits changed on two devices add up on both. None is dropped, and none is there twice', added && both.every((t) => t.match(/marzipan/g).length === 1), both);

    // ---- the page itself is renewed ----
    await says(phone, done); await page.waitForFunction(() => !document.querySelector('#play').inert);
    const site = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-site-')), now = path.join(__dirname, '..', 'dist', 'server'); fs.readdirSync(now).forEach((f) => fs.copyFileSync(path.join(now, f), path.join(site, f)));
    fs.writeFileSync(path.join(site, 'index.html'), fs.readFileSync(path.join(site, 'index.html'), 'utf8').replace(/<meta name="page" content="[^"]+">/, '<meta name="page" content="the-next-one">'));
    await home.stop(); home.site = site; await home.go(); const page2 = () => page.evaluate(() => document.querySelector('meta[name="page"]').content);
    await phone.tab('story'); await page.fill('#act', 'half a sentence'); await look(phone); await says(phone, done); ok('a newer page doesn’t come while something is being typed', (await page2()) !== 'the-next-one' && (await page.inputValue('#act')) === 'half a sentence');
    await page.fill('#act', ''); await page.click('#hideBtn'); await look(phone); await says(phone, done); ok('nor behind the quick hide', (await page2()) !== 'the-next-one' && !(await page.evaluate(() => document.querySelector('#cover').hidden)));
    await page.evaluate(() => document.querySelector('#coverClose').click()); 
    /* looking while the safe is being asked already doesn't count, so it may take a second time */
    let fresh = false; const load = page.waitForEvent('load').then(() => { fresh = true; }); while (!fresh) { await look(phone).catch(() => { /* it is on its way */ }); await Promise.race([load, new Promise((r) => setTimeout(r, 1500))]); } await inside(phone);
    ok('but the next time somebody comes back to it, and the life goes on', (await page2()) === 'the-next-one' && /Continue as Dov Harrow/.test(await page.textContent('#contBtn')), await page2());
    await phone.resume(); ok('once is enough', (await page.evaluate(() => sessionStorage.getItem('goodstanding.newer'))).startsWith('the-next-one'));
    await home.stop(); home.clean(); fs.rmSync(site, { recursive: true, force: true });
  }
  /* the way back when nobody knows the six words any more: a new disk, and the devices bring everything again */
  async function forgotten() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gold', 'Dov Harrow') }), page = phone.page, first = await moveIn(phone);
    await page.evaluate((s) => localStorage.setItem('goodstanding.life.v2.' + s.gid, JSON.stringify(s)), life('gshelf', 'Ana Petrov')); await page.reload(); await inside(phone); await phone.resume(); await says(phone, done);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, first); await computer.resume(); await computer.say('pack a bag'); await says(computer, done);
    await home.stop(); fs.readdirSync(home.dir).forEach((f) => fs.rmSync(path.join(home.dir, f))); await home.go();
    await look(phone); await says(phone, /logged out/); await phone.say('count the doors'); await page.waitForFunction(() => /You’re logged out/.test(document.querySelector('#view-story').textContent));
    await page.locator('.safeline button', { hasText: 'Log in' }).click(); const second = await moveIn(phone); await phone.resume(); await says(phone, done);
    const there = await list(phone); ok('after a new passphrase the phone puts all its lives up again', second !== first && J(there.lives.map((l) => l.id).sort()) === '["gold","gshelf"]' && there.lives.every((l) => l.n === 1), there.lives);
    await computer.page.reload(); await computer.page.waitForSelector('#login:not([hidden])'); await logIn(computer, second); await computer.resume(); await says(computer, done);
    const both = Object.values(await inBrowser(computer)); ok('and what the computer had played on its own comes along beside it', both.length === 3 && both.some((t) => /pack a bag/.test(t)) && both.some((t) => /count the doors/.test(t)) && (await list(computer)).lives.length === 3, await inBrowser(computer));
    await home.stop(); home.clean();
  }
  /* a tab and the app on the home screen: one browser with two windows on the same life, and one safe */
  async function twoWindows() {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gtwo', 'Dov Harrow'), wants: { set: true, likes: [], never: [], neverOwn: 'marzipan' } }), page = phone.page, words = await moveIn(phone); await phone.resume(); await says(phone, done);
    const app = await world.open({ beside: phone }), both = [phone, app], cut = (g) => g.page.route(at + '/safe**', (r) => r.abort()), join = (g) => g.page.unroute(at + '/safe**'), lives = async () => (await list(phone)).lives.length;
    const aside = (g) => g.page.evaluate(() => Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })), front = (g) => g.page.evaluate(() => Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }));
    await inside(app); await app.resume(); await says(app, done); await aside(phone);

    // ---- limits set in one, while the other still has the old ones in mind ----
    await app.tab('more'); await app.page.click('#wantsBtn'); await app.page.fill('#wsNeverOwn', 'marzipan, wasps'); await app.page.click('#wsDone'); await app.tab('story'); await app.say('ring the bell'); await says(app, done); await aside(app);
    /* a setting is changed in the old one, which sends it to the safe on its own account */
    const sent = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url() === at + '/safe/sheet'); await page.evaluate(() => [...document.querySelectorAll('[name=mSpeed]')].find((n) => !n.checked).click()); await sent; await page.waitForTimeout(500);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words);
    const limits = await computer.page.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.wants')).neverOwn); ok('an older window never puts its older limits over the newer ones in the safe', limits === 'marzipan, wasps', limits);
    ok('nor its older story, here or there', J(await inBrowser(phone)) === J({ gtwo: 'So you did: ring the bell. Snow falls.' }) && (await lives()) === 1 && /ring the bell/.test((await inBrowser(computer)).gtwo), [await inBrowser(phone), await list(phone)]);
    await front(phone); await look(phone); await page.waitForFunction(() => /ring the bell/.test(document.querySelector('#view-story').textContent)); await says(phone, done);

    // ---- both go on while the safe is away ----
    await computer.page.goto('about:blank'); for (const g of both) { await aside(g); await cut(g); }
    await app.say('go up'); await phone.say('go down'); for (const g of both) { await join(g); await front(g); await look(g); } for (const g of both) await says(g, done);
    const here = Object.values(await inBrowser(phone)).sort(); ok('when both windows go on, there are two lives, here and in the safe, and never three', J(here) === J(['So you did: go down. Snow falls.', 'So you did: go up. Snow falls.']) && (await lives()) === 2, [here, await list(phone)]);
    await phone.say('knock'); await says(phone, done); await app.say('listen'); await says(app, done); ok('and each window goes on with its own', J(Object.values(await inBrowser(phone)).sort()) === J(['So you did: knock. Snow falls.', 'So you did: listen. Snow falls.']) && (await lives()) === 2, await inBrowser(phone));

    // ---- the way out ----
    const press = (t) => app.page.locator('#safeBox').getByRole('button', { name: t }).click(); await app.tab('more'); await press(/^Log out$/); await press('remove it');
    await app.page.waitForURL(at + '/door'); await page.waitForURL(at + '/door'); await page.waitForTimeout(300);
    ok('logging out and removing everything closes the other window too, and nothing is written again', !(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('goodstanding.')))).length, await page.evaluate(() => Object.keys(localStorage)));
    await home.stop(); home.clean();
  }

  /* a tab that only stands on the title looks after the safe as well. It has to tell the window where the life is being played what became of it */
  async function behindTheBack() {
    const home = await serve(), at = home.at, app = await world.open({ at, save: life('gback', 'Dov Harrow') }), words = await moveIn(app); await app.resume(); await app.say('ring the bell'); await says(app, done);
    const tab = await world.open({ beside: app }), computer = await world.open({ at, mouse: true }), all = (g) => g.page.evaluate(() => Object.keys(localStorage).filter((k) => /^goodstanding\.(life|save)\.v2/.test(k)).map((k) => JSON.parse(localStorage.getItem(k)).log.filter((e) => e.t === 'you').map((e) => /(\w+)\W*$/.exec(e.text)[1]).join(' ')).sort());
    const away = (g) => g.page.route(at + '/safe**', (r) => r.abort()), back = (g) => g.page.unroute(at + '/safe**'), lives = async () => (await list(computer)).lives.length, title = (g) => g.page.waitForFunction(() => /so now there are two of it|so here it stays/.test(document.querySelector('#title').textContent));
    await inside(tab); await logIn(computer, words); await computer.resume(); await away(app); await away(tab); await computer.say('go up'); await says(computer, done); await app.say('go down');
    await back(tab); await look(tab); await title(tab); await app.say('knock'); await back(app); await look(app); await says(app, done);
    ok('a life that another window had to give a new name goes on under that one, and there are two, not three', J(await all(app)) === J(['back bell down knock', 'back bell up']) && (await lives()) === 2, [await all(app), await list(computer)]);
    ok('and whoever plays it is told', /on two devices at once, so now there are two of it/.test(await app.seen()));
    /* the same when the other device erases it meanwhile, and the window here has nothing new yet */
    await look(computer); await says(computer, done); await computer.tab('more'); const mine = await app.page.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.save.v2')).gid);
    await computer.page.locator('.life:visible', { hasText: 'knock' }).getByRole('button', { name: /^Open/ }).click(); await computer.ready(); await away(app); await away(tab); await app.say('wait'); await computer.tab('more'); await computer.page.click('#wipeAsk'); await computer.page.click('#wipeYes'); await until(computer, async () => (await list(computer)).gone.indexOf(mine) >= 0);
    await back(tab); await look(tab); await tab.page.waitForFunction(() => /so here it stays/.test(document.querySelector('#title').textContent)); await back(app); await look(app); await says(app, done); await app.say('listen'); await says(app, done);
    ok('so does one that was erased on the other device', J(await all(app)) === J(['back bell down knock wait listen', 'back bell up']) && (await lives()) === 2 && /so here it stays/.test(await app.seen()), [await all(app), await list(computer)]);
    /* the new name is given at the very instant at which the story goes on under the old one, so what lies under the new one is a move behind */
    const into = async (g, word) => { const on = await g.saved(); if (on && on.chronicle.slice(-1)[0].includes(word)) await g.resume(); else { await g.page.locator('.life:visible', { hasText: word }).getByRole('button', { name: /^Open/ }).click(); await g.ready(); } };
    await look(computer); await computer.page.waitForFunction(() => Object.keys(localStorage).some((k) => /You listen/.test(localStorage.getItem(k)))); await into(computer, 'listen'); await away(app); await away(tab);
    const was = await app.saved(); await computer.say('go left'); await says(computer, done); const other = await computer.saved(); await app.say('nod');
    await tab.page.evaluate(([s, o]) => {
      const n = JSON.parse(localStorage.getItem('goodstanding.safe')); n.moved[s.gid] = { to: 'gnewname', why: 'Now there are two of it.' }; localStorage.setItem('goodstanding.safe', JSON.stringify(n));
      localStorage.setItem('goodstanding.save.v2', JSON.stringify(Object.assign(s, { gid: 'gnewname', kept: null }))); localStorage.setItem('goodstanding.now', 'gnewname'); localStorage.setItem('goodstanding.life.v2.' + o.gid, JSON.stringify(o));
    }, [was, other]);
    await app.page.waitForFunction(() => /Now there are two of it/.test(document.querySelector('#view-story').textContent)); await back(app); await back(tab); await look(app); await says(app, done); await app.say('smile'); await says(app, done);
    ok('and there is no third one when that happens at the same instant', J(await all(app)) === J(['back bell down knock wait listen left', 'back bell down knock wait listen nod smile', 'back bell up']) && (await lives()) === 3, [await all(app), await list(computer)]);
    await home.stop(); home.clean();
  }

  /* Both devices go on from the same moment, and this browser has no room left. kept: whether the last move here still fitted. Both ways on are in
     the safe all the same, and as soon as there is room they are here too */
  async function twoWaysAndNoRoom(kept) {
    const home = await serve(), at = home.at, phone = await world.open({ at, save: life('gfull', 'Dov Harrow') }), words = await moveIn(phone); await phone.resume(); await says(phone, done);
    const computer = await world.open({ at, mouse: true }); await logIn(computer, words); await computer.resume(); await phone.page.route(at + '/safe**', (r) => r.abort());
    const fill = () => phone.page.evaluate(() => { let s = 'x'.repeat(1 << 20), i = 0; while (s) { try { localStorage.setItem('filler' + i, s); i++; } catch (e) { s = s.slice(0, s.length >> 1); } } });
    if (!kept) await fill(); await phone.say('go up'); if (kept) await fill(); await computer.say('go down'); await says(computer, done);
    const both = J(['So you did: go down. Snow falls.', 'So you did: go up. Snow falls.']); await phone.page.unroute(at + '/safe**'); await look(phone); await until(phone, async () => (await list(phone)).lives.length > 1); const safe = (await list(phone)).lives.length;
    ok('without room in the browser both ways on are in the safe' + (kept ? ', also when the last move still fitted' : ''), safe === 2 && /go up/.test(await phone.story()), [safe, await phone.story()]);
    await phone.page.evaluate(() => Object.keys(localStorage).filter((k) => /^filler/.test(k)).forEach((k) => localStorage.removeItem(k))); await phone.say('wait'); await says(phone, done); await phone.page.reload(); await inside(phone); await until(phone, async () => Object.keys(await inBrowser(phone)).length > 1);
    ok('and with room again they are both here', J(Object.values(await inBrowser(phone)).sort()) === both.replace('go up', 'wait') && (await list(phone)).lives.length === 2, [await inBrowser(phone), (await list(phone)).lives]);
    await home.stop(); home.clean();
  }
  await Promise.all([lostWords(), neverInTheWay(), forgotten(), twoWindows(), behindTheBack(), twoWaysAndNoRoom(false), twoWaysAndNoRoom(true)]);
  await world.finish();
});
