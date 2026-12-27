// The game at the owner's own address, on two devices with one safe: moving in, going on elsewhere, a server that goes away, a browser that
// lost everything. test/server.test.js tries the server alone, test/safe-lives.test.js what can happen to lives.
const { start, run, gm, J, KEY } = require('./stand-in');
const { serve, moveIn, logIn, says, wipe, look, installable } = require('./address');
const fs = require('fs'), path = require('path');

run(async () => {
  let queue = [];
  const world = await start({ reply: () => (queue.length ? queue.shift() : gm('Snow on the roof.')), allowed: [/Failed to load resource/, /net::ERR/, /An unknown error occurred when fetching the script/] });
  const { ok } = world, home = await serve(), sent = [], app = installable();
  /* everything a device sends to the server, to see that none of it can be read */
  const listen = (g) => g.ctx.on('request', (r) => { if (r.url().startsWith(home.at)) sent.push(r.url() + J(r.headers()) + (r.postDataBuffer() || Buffer.alloc(0)).toString('latin1')); });

  // ---- moving in ----
  const phone = await world.open({ at: home.at }), page = phone.page; listen(phone);
  ok('before anyone has moved in, the address leads to the door', page.url() === home.at + '/door');
  ok('and says nothing else', (await page.evaluate(() => fetch('/safe').then((r) => r.status))) === 401);
  /* chance is told to say the same word three times, and after that it is left alone */
  await page.waitForSelector('#first:not([hidden])'); const [shown, first] = await page.evaluate(() => {
    const real = crypto.getRandomValues.bind(crypto), read = () => [...document.querySelectorAll('#tag li')].map((n) => n.textContent), was = read(); let once = true;
    crypto.getRandomValues = (a) => { if (!once || a.length !== 6) return real(a); once = false; a.set([7, 7, 7, 1, 2, 3]); return a; };
    document.querySelector('#others').click(); crypto.getRandomValues = real; return [read(), was];
  });
  ok('other words are one tap away, and no word comes twice', shown.length === 6 && new Set(shown).size === 6 && J(shown) !== J(first), [first, shown]);
  const words = await moveIn(phone);
  ok('six words open it', words.split(' ').length === 6 && page.url() === home.at + '/', words);
  await page.waitForFunction(() => !document.querySelector('#newBtn').disabled);
  await page.click('#newBtn'); await page.fill('#pcName', 'Vesna Okoro');
  queue = [gm('Maya holds the lamp while you climb. “Mind the third stair,” she says.', { chronicle: 'You fixed the lamp on the back stairs.', picture: { shot: 'Maya on the stairs with a lamp.', frame: 'wide' } })];
  await page.click('#beginBtn'); await phone.ready(); await page.waitForSelector('figure.plate img[src^="blob:"]');
  await says(phone, /^Everything is in your safe/);
  const list = () => page.evaluate(() => fetch('/safe').then((r) => r.json())); let there = await list();
  ok('a few seconds after a turn the life is in the safe, with its pictures', there.lives.length === 1 && Object.keys(there.lives[0].pics).length === 2, there);
  await phone.tab('more'); await page.click('#wantsBtn'); await page.fill('#wsNeverOwn', 'marzipan'); await page.click('#wsDone'); await page.selectOption('#mText', 'test-plain-text');
  await page.locator('#safeBox').scrollIntoViewIfNeeded(); await says(phone, /^Everything is in your safe/); await phone.shot('safe-more'); await phone.tab('story');
  ok('no sideways overflow (safe)', !(await phone.overflow()));

  // ---- the home screen ----
  await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.__asked = true; }; window.dispatchEvent(e); });
  await phone.tab('more'); await page.locator('#safeBox').getByRole('button', { name: 'Add to home screen' }).click();
  ok('when Chrome offers it, one tap under More puts the game on the home screen', await page.evaluate(() => window.__asked === true)); await phone.tab('story');
  const against = await app; if (against) ok('and Chrome has nothing against it', !against.length, against); else console.log('SKIP whether Chrome would put it on a home screen: that takes the full browser, and there is only the small one here');

  // ---- another device ----
  const computer = await world.open({ at: home.at, blank: true, mouse: true, viewport: { width: 1100, height: 800 } }), desk = computer.page; listen(computer);
  await desk.waitForSelector('#login:not([hidden])'); await desk.fill('#pass', words.replace(/\w+$/, 'marmalade')); await desk.keyboard.press('Enter'); await desk.waitForSelector('#loginNote.warn');
  ok('a wrong passphrase gets nothing', /That isn’t it. 4 tries left/.test(await desk.textContent('#loginNote')) && (await desk.evaluate(async () => [(await fetch('/safe')).status, (await fetch('/')).url]))[0] === 401, await desk.textContent('#loginNote'));
  await logIn(computer, words); await desk.waitForFunction(() => /Continue as Vesna Okoro/.test(document.querySelector('#contBtn').textContent));
  ok('the right one brings the life along, but not the Venice key or the tick', !(await desk.evaluate((k) => JSON.stringify(localStorage).includes(k), KEY)) && !(await desk.isChecked('#adult')) && await desk.isDisabled('#contBtn'));
  ok('the wants and the settings come too, and no voice is on', await desk.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.wants')).neverOwn === 'marzipan' && JSON.parse(localStorage.getItem('goodstanding.settings')).textModel === 'test-plain-text' && !JSON.parse(localStorage.getItem('goodstanding.settings')).read));
  const drawn = world.images.length + world.likes.length;
  await desk.fill('#keyTitleIn', KEY); await desk.keyboard.press('Enter'); await desk.check('#adult'); await computer.resume(); await desk.waitForSelector('figure.plate img[src^="blob:"]');
  ok('it goes on where it was, and its picture comes out of the safe', /Mind the third stair/.test(await computer.story()) && world.images.length + world.likes.length === drawn, [drawn, world.images.length + world.likes.length]);
  queue = [gm('Hannah has locked the pantry. She won’t say why.', { chronicle: 'Hannah locked the pantry.' })]; await computer.say('I try the pantry'); await says(computer, /^Everything is in your safe/);

  // ---- back to the phone, which was left open in the middle of the story ----
  await page.fill('#act', 'I was going to say'); await look(phone); await page.waitForFunction(() => /locked the pantry/.test(document.querySelector('#view-story').textContent));
  ok('the phone catches up by itself, and says so', /Here it has caught up/.test(await phone.story()) && (await page.inputValue('#act')) === 'I was going to say', await page.inputValue('#act'));
  ok('it is still one life', (await page.locator('.life').count()) === 0 && (await list()).lives.length === 1);
  await phone.shot('safe-caught-up');

  // ---- the server goes away in the middle of the game ----
  await home.stop();
  queue = [gm('The lights go out. Everybody is suddenly very quiet.')]; await phone.say('I knock on the pantry door');
  ok('the game plays on when the server stops', /suddenly very quiet/.test(await phone.story()));
  await says(phone, /doesn’t answer/); await phone.tab('more'); await page.locator('#safeBox').scrollIntoViewIfNeeded(); await phone.shot('safe-away');
  ok('and says what waits', /1 life waits here/.test(await page.textContent('#safeBox .keytag')), await page.textContent('#safeBox .keytag'));
  await page.reload(); await page.waitForSelector('#title:not([hidden])'); await phone.resume();
  ok('it even opens without the server, from the copy on the phone', /suddenly very quiet/.test(await phone.story()));
  const between = await home.between(); await page.reload(); const opens = await page.waitForSelector('#contBtn', { timeout: 8000 }).then(() => true, () => false);
  ok('and when somebody else answers in the server’s place', opens, (await page.textContent('body')).slice(0, 160)); await between(); if (!opens) await page.reload(); await phone.resume();
  queue = [gm('Somebody finds a candle.')]; await phone.say('I feel along the wall');
  await home.go(); await look(phone); await says(phone, /^Everything is in your safe/);
  await desk.reload(); await computer.resume();
  ok('what was played meanwhile goes up once the server is back', /Somebody finds a candle/.test(await computer.story()));

  // ---- a phone that lost everything ----
  await wipe(phone); await page.goto(home.at + '/'); ok('a browser without its data stands at the door again', page.url() === home.at + '/door');
  await logIn(phone, words); await page.waitForFunction(() => /Continue as Vesna Okoro/.test(document.querySelector('#contBtn').textContent));
  await page.fill('#keyTitleIn', KEY); await page.click('#keyTitle .keyrow button'); await page.check('#adult'); await phone.resume(); await page.waitForSelector('figure.plate img[src^="blob:"]');
  ok('the passphrase brings everything back', /Mind the third stair/.test(await phone.story()) && /Somebody finds a candle/.test(await phone.story()));

  // ---- what anybody else could read ----
  await home.stop();
  const secrets = [words, words.split(' ').slice(0, 2).join(' '), KEY, 'Vesna', 'third stair', 'marzipan', 'back stairs', 'good-standing', 'test-plain-text'], files = fs.readdirSync(home.dir), disk = files.map((f) => fs.readFileSync(path.join(home.dir, f)).toString('latin1')).join('\n');
  const found = (text) => secrets.filter((s) => text.includes(s) || text.includes(Buffer.from(s, 'utf16le').toString('latin1')));
  ok('the disk holds the safe, and nothing on it can be read', files.includes('safe.db') && files.includes('pictures.db') && disk.length > 20000 && !found(disk).length && !/PNG\r\n|RIFF....WEBP/.test(disk), [files, disk.length, found(disk)]);
  ok('nor anything the devices sent there', sent.length > 20 && !found(sent.join('\n')).length, [sent.length, found(sent.join('\n'))]);
  ok('the server’s log says nothing about the game', !found(home.said.join('\n')).length && home.said.length < 8, home.said);

  // ---- the file ----
  const file = await world.open({}), text = fs.readFileSync(path.join(__dirname, '..', 'dist', 'GoodStanding.html'), 'utf8');
  await file.page.waitForFunction(() => !document.querySelector('#newBtn').disabled);
  ok('the file knows of no server', !/['"`]\/(?:safe|door)\b|serviceWorker\.register|goodstanding\.safe/.test(text) && /stay in this browser/.test(await file.page.textContent('#staysHere')) && !(await file.page.$('#safeTitle')));
  await world.finish(); home.clean();
});
