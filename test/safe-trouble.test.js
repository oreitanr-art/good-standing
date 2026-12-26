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
    await page.evaluate(() => document.querySelector('#coverClose').click()); await Promise.all([page.waitForEvent('load'), look(phone)]); await inside(phone);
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
  await Promise.all([lostWords(), neverInTheWay(), forgotten()]);
  await world.finish();
});
