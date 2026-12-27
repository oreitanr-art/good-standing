// Looks: one line for each person, the same in every picture and every scene. The creation form, the cast, people the game master
// brings in, pictures drawn from portraits, and changing a look by hand.
const { start, run, gm, midgame, png, KEY, OUT, J } = require('./stand-in');
const HANNAH = 'woman of 26, fair skin, dark brown curly hair in a loose bun with stray curls, brown eyes, black-framed glasses, average height, slender, medium bust';
const hannah = { id: 'p1', name: 'Hannah Weiss', cast: 'hannah', trust: 2, pull: 2 };
const shot = (text, who, more) => ({ picture: Object.assign({ who, shot: text, frame: 'wide', adult: false }, more) });

run(async () => {
  let next = gm('Snow on the roof.'), refuse = 0;
  const world = await start({ reply: () => next, judge: (kind, text) => (/Zelda Quorn/.test(text) ? 'REALPERSON' : 'CLEAR'), like: () => (refuse ? refuse : 200), allowed: [/status of (422|400|500)/] });
  const { ok, chats, images, likes, screens } = world;
  const last = (l) => l[l.length - 1];
  const still = (page) => page.waitForFunction(() => !document.querySelector('figure.plate > .ph, figure.plate .pbusy') && ![...document.querySelectorAll('.looksbox .ghost, #mugBtn, #idMake')].some((b) => b.textContent === 'Developing'), null, { timeout: 15000 });

  // ---- the creation form ----
  let g = await world.open({ settings: { tone: 'explicit' } }), page = g.page;
  await page.click('#newBtn');
  const line = () => page.textContent('#idLine');
  ok('the form shows the line on record, word for word', /^Woman of 32, light olive skin, shoulder-length dark brown hair, brown eyes, average height and lean, medium bust\.$/.test(await line()), await line());
  await page.check('#pk-skin-1', { force: true }); await page.check('#pk-hair-0', { force: true }); await page.selectOption('#pk-cut', 'bob'); await page.check('#pk-eyes-3', { force: true });
  await page.selectOption('#pk-tall', 'tall'); await page.selectOption('#pk-build', 'slender'); await page.selectOption('#pk-bust', 'small bust'); await page.selectOption('#pk-glasses', { index: 1 }); await page.fill('#pk-age', '38');
  ok('every choice is in it', (await line()).startsWith('Woman of 38, fair skin, black chin-length bob, green eyes, tall and slender, small bust, round wire-rimmed glasses'), await line());
  ok('a drawing shows it before there is any picture', (await page.locator('#idMug svg').getAttribute('aria-label')).startsWith('Photofit: woman of 38, fair skin') && images.length === 0);
  await page.fill('#pcLook', 'short red hair, scar on the chin, a yellow raincoat');
  ok('your own words win, and clothes stay out of it', (await line()).startsWith('Woman of 38, short red hair, scar on the chin, fair skin, green eyes, tall and slender') && !/bob|raincoat/.test(await line()), await line());
  ok('choices your words replaced step back, the others don’t', await page.locator('.pick.said').count() === 1 && /In your own words/.test(await page.textContent('#pk-hair-label')) && /Green/.test(await page.textContent('#pk-eyes-label')));
  await page.evaluate(() => document.querySelector('.looks').scrollIntoView());
  await page.screenshot({ path: OUT + '/looks-create.png' });
  await page.fill('#pk-age', '19'); await page.click('#beginBtn');
  ok('an age under 21 can’t begin', /21 or over/.test(await page.textContent('#lookWarn')) && chats.length === 0);
  await page.fill('#pk-age', '38'); await page.fill('#pcLook', 'woman of 20, short red hair'); await page.click('#beginBtn');
  ok('nor can one in your own words', await page.isVisible('#lookWarn') && chats.length === 0);
  await page.click('#idMake');
  ok('and no portrait is made of it', images.length === 0 && screens.length === 0);
  await page.fill('#pcLook', 'short red hair, a yellow raincoat');
  ok('the warning goes once it’s put right', !(await page.isVisible('#lookWarn')));
  await page.click('#idMake'); await page.waitForSelector('#idMug img'); await still(page);
  ok('a portrait can be made on the form, read like every other', images.length === 1 && screens.length === 1 && last(images).model === 'seedream-v5-5' && /^Waist-up portrait of a woman of 38 \(short red hair, fair skin, green eyes.*wearing a yellow raincoat/.test(last(images).prompt), last(images));
  ok('no sideways overflow (creation)', !(await g.overflow()));
  await page.selectOption('#pk-glasses', '');
  ok('change something and it says the portrait is out of date', /earlier version/.test(await page.textContent('#idNote')) && await page.locator('#idMug.old').count() === 1);
  await page.selectOption('#pk-glasses', { index: 1 });
  next = gm('Snow on the roof.', shot('The protagonist waits under a lamp.', ['the protagonist']));
  await page.click('#beginBtn'); await g.ready(); await still(page);
  let s = await g.saved();
  ok('the game begins with that line, those clothes and that portrait', s.pc.picLook.startsWith('woman of 38, short red hair, fair skin') && s.pc.wear === 'a yellow raincoat' && s.pc.portrait === 1 && s.faces.me === s.pc.picLook && images.length === 1, s.pc);
  ok('and the first picture is drawn from it', likes.length === 1 && likes[0].images.length === 1 && likes[0].prompt.startsWith('A woman of 38 (short red hair'));
  await g.ctx.close();

  // ---- the woman with the glasses stays the woman with the glasses ----
  /* a save in which the written look is wrong, and the story has made it worse */
  g = await world.open({ save: midgame({ settings: { tone: 'explicit', pics: 'all' }, contacts: [Object.assign({}, hannah, { look: 'woman, 26, dark brown skin, long blonde hair, full bust' })], log: [{ t: 'gm', id: 2, text: 'Hannah Weiss closes the file.' }] }) }); page = g.page;
  await g.resume();
  await g.tab('people'); await page.locator('.who', { hasText: 'Hannah Weiss' }).locator('.words .tool').click();
  ok('a save gets the cast’s own looks back', (await page.textContent('.who')).includes('black-framed glasses') && !/blonde/.test(await page.textContent('.who')), await page.textContent('.who'));
  await g.tab('story');
  let n = likes.length, m = images.length;
  next = gm('Hannah takes off her glasses and looks at you.', Object.assign({ state: { contacts_add: [{ name: 'Hannah Weiss', age: 26, look: 'woman, 26, dark brown skin, blonde hair, huge bust' }] } }, shot('A slender woman with dark brown skin and long blonde hair sits at a steel desk in a charcoal jumper under a green lamp, her pale eyes on the page, reading a file. A dark-skinned clerk waits at the door.', ['Hannah Weiss'])));
  await g.say('I sit down across from Hannah'); await still(page);
  s = await g.saved();
  ok('the game master can’t rewrite her', s.contacts[0].look === HANNAH && s.contacts[0].wear === 'charcoal wool jumper, tartan skirt, ink on her hands');
  const p1 = last(likes);
  ok('a picture that describes her wrongly is drawn from her record', p1.prompt.startsWith('A woman of 26 (fair skin, dark brown curly hair in a loose bun with stray curls, brown eyes, black-framed glasses, average height, slender, medium bust) sits at a steel desk in a charcoal jumper') && !/dark brown skin|blonde|pale eyes/.test(p1.prompt) && /her eyes on the page/.test(p1.prompt), p1.prompt);
  ok('a stranger beside her is left as described', /A dark-skinned clerk waits at the door/.test(p1.prompt));
  ok('and from her painting, without making a new portrait', likes.length === n + 1 && images.length === m && p1.images.length === 1 && /Picture 1 shows the woman/.test(p1.prompt));
  ok('the player sees her name in the picture’s text, and none of the mistake', /^Hannah sits at a steel desk in a charcoal jumper/.test(last(s.log.filter((e) => e.pic)).pic.shot), last(s.log.filter((e) => e.pic)).pic);
  const direct = async (text) => { const f = page.locator('figure.plate').last(); if (!(await f.locator('.direct').count())) await f.locator('.ptools .pb', { hasText: 'Edit' }).click(); await f.locator('.direct textarea').fill(text); await f.locator('.direct .primary').click(); await still(page); };
  n = likes.length; m = images.length;
  await direct('Hannah at the window with long red hair, no glasses, laughing');
  ok('in a picture you write yourself, your words win over the record', images.length === m + 1 && likes.length === n && /^A woman of 26 \(fair skin, brown eyes, average height, slender, medium bust\) at the window with long red hair, no glasses, laughing/.test(last(images).prompt), last(images).prompt);
  await direct('Hannah at the window, laughing, her hair wet');
  ok('and the next one is her again', likes.length === n + 1 && last(likes).prompt.startsWith('A woman of 26 (fair skin, dark brown curly hair in a loose bun with stray curls, brown eyes, black-framed glasses') && /laughing, her hair wet/.test(last(likes).prompt), last(likes).prompt);
  next = gm('She walks you to the lift.', shot('Hannah and the protagonist wait at a lift, the protagonist in front. Hannah’s hand rests on the rail.', ['Hannah Weiss', 'the protagonist']));
  await g.say('I walk out with Hannah'); await still(page);
  const p2 = last(likes), body = (t) => (t.match(/woman of 26 \([^)]*\)/) || [])[0];
  ok('scene after scene she is the same, word for word', body(p2.prompt) && body(p2.prompt) === body(p1.prompt));
  ok('two people are told apart, with a portrait only for the one who has one', p2.images.length === 1 && /Picture 1 shows the woman\./.test(p2.prompt), p2.prompt);
  ok('the game master is told her looks, and that they are fixed', g.rules().includes('Looks: ' + HANNAH) && /Looks are fixed/.test(g.rules()) && g.last().includes('"look":"' + HANNAH));
  const older = last(chats).messages.filter((x) => x.role === 'assistant').map((x) => x.content).join('\n');
  ok('its own earlier slip isn’t repeated to it', /steel desk/.test(older) && !/with dark brown skin/.test(older), older);

  // ---- someone the game master makes up ----
  n = likes.length; m = images.length;
  next = gm('Hesper Lune sells you a coil of rope.', Object.assign({ state: { contacts_add: [{ name: 'Hesper Lune', age: 44, pronouns: 'she', note: 'Sells rope', look: 'woman, 44, tan skin, grey braid, leather apron' }] } }, shot('Hesper holds out a coil of rope across a market stall.', ['Hesper Lune'])));
  await g.say('I buy a rope'); await still(page);
  const hesper = (x) => x.contacts.find((p) => p.name === 'Hesper Lune');
  let h1 = hesper(await g.saved());
  ok('what she left open is settled before the first picture', h1.look.startsWith('woman, 44, tan skin, grey braid') && [/eyes/, /height|tall|short/, /bust/].every((r) => r.test(h1.look)) && h1.wear === 'leather apron', h1);
  ok('once is not enough for a portrait', images.length === m + 1 && likes.length === n && /tan skin, grey braid/.test(last(images).prompt));
  next = gm('Hesper waves.', Object.assign({ state: { contacts_add: [{ name: 'Hesper Lune', look: 'woman, 44, fair skin, black hair, blue eyes' }] } }, shot('Hesper waves from a doorway.', ['Hesper Lune'])));
  await g.say('I wave back'); await still(page);
  const h2 = hesper(await g.saved());
  ok('later descriptions change nothing', h2.look === h1.look);
  ok('the second time she gets a portrait, once, dressed, and the scene is drawn from it', images.length === m + 2 && /^Waist-up portrait of a woman \(44, tan skin, grey braid.*wearing leather apron|^Waist-up portrait of .*tan skin, grey braid.*wearing leather apron/.test(last(images).prompt) && likes.length === n + 1 && last(likes).images.length === 1, last(images).prompt);
  ok('glasses are only ever mentioned for someone who wears them', !/glasses/.test(last(likes).prompt) && (p1.prompt.match(/glasses/g) || []).length === 1, last(likes).prompt);
  await g.say('I wave again'); await still(page);
  ok('never a second portrait by itself', images.length === m + 2 && likes.length === n + 2);

  // ---- how it is kept ----
  refuse = png(240, 160); await g.say('I wave from the stairs'); await still(page); s = await g.saved();
  const kept = await page.evaluate((k) => new Promise((done) => { indexedDB.open('goodstanding').onsuccess = (e) => { e.target.result.transaction('pics').objectStore('pics').get(k).onsuccess = (x) => done({ type: x.target.result.type, size: x.target.result.size }); }; }), s.gid + ':' + last(s.log.filter((e) => e.img)).id);
  ok('it comes whole and is kept small', last(likes).output_format === 'png' && kept.type === 'image/jpeg' && kept.size < refuse.length * .8, [kept, refuse.length]);

  // ---- when a picture can't be drawn from portraits ----
  refuse = 422; n = likes.length; m = images.length;
  await g.say('I wave once more'); await still(page);
  ok('refused, it is made from the words instead', likes.length === n + 1 && images.length === m + 1 && /grey braid/.test(last(images).prompt) && (await page.locator('.pfail').count()) === 0);
  refuse = 0;
  await g.tab('more'); await page.uncheck('#mLike'); await g.tab('story');
  n = likes.length; m = images.length;
  await g.say('I wave a last time'); await still(page);
  ok('the setting turns it off', likes.length === n && images.length === m + 1);
  await g.tab('more'); await page.check('#mLike'); await g.tab('story');

  // ---- what a portrait is never used for ----
  n = likes.length;
  next = gm('Tess Arrow drops a parcel.', Object.assign({ state: { contacts_add: [{ name: 'Tess Arrow', age: 17, pronouns: 'she', note: 'Runs messages', look: 'thin, red hair' }] } }, shot('Tess hands a parcel to the protagonist.', ['Tess Arrow', 'the protagonist'])));
  await g.say('I take the parcel'); await still(page);
  ok('someone under 18 on record: safe mode forced, the plain model, no portraits', likes.length === n && last(images).model === 'z-image-turbo' && last(images).safe_mode === true && /aged 17/.test(last(images).prompt) && !/\bwoman\b/.test(last(images).prompt.split('hands')[0]), last(images));
  ok('safe mode is on in every picture drawn from a portrait', likes.length > 4 && likes.every((b) => b.safe_mode === true && b.modelId === 'seedream-v5-5-edit'));

  // ---- changing a look by hand ----
  await g.tab('people');
  const card = (name) => page.locator('.who', { hasText: name });
  await card('Hesper Lune').locator('.words .tool').click();
  ok('her portrait is on her card', (await card('Hesper Lune').locator('.face img').count()) === 1);
  await card('Hesper Lune').locator('.looksbox .tool', { hasText: 'Change' }).click();
  await page.fill('#lk-look', 'schoolgirl, red hair'); await page.click('.looksbox .primary');
  ok('a young look is refused', /clearly an adult/.test(await page.textContent('#lkNote')) && hesper(await g.saved()).look === h1.look);
  await page.fill('#lk-look', 'woman of 30, tan skin, silver crop, green eyes, tall, lean, small bust, eyepatch'); await page.fill('#lk-wear', 'a red coat'); await page.click('.looksbox .primary');
  const h3 = hesper(await g.saved());
  ok('yours is kept, with the age on record', h3.look === 'woman of 44, tan skin, silver crop, green eyes, tall, lean, small bust, eyepatch' && h3.wear === 'a red coat' && h3.mine === 1, h3);
  ok('her old portrait says it is old', /earlier look/.test(await card('Hesper Lune').locator('.looksbox').textContent()) && (await card('Hesper Lune').locator('.face .old').count()) === 1);
  m = images.length;
  await card('Hesper Lune').locator('.looksbox .ghost', { hasText: 'Redo portrait' }).click(); await still(page);
  ok('and one tap makes a new one, read before it is sent', images.length === m + 1 && /silver crop, green eyes.*wearing a red coat/.test(last(images).prompt) && /silver crop/.test(last(screens)) && (await g.saved()).faces[h3.id] === h3.look);
  ok('nobody young has a portrait or a way to make one', (await card('Tess Arrow').locator('.face').count()) === 0 && (await card('Tess Arrow').locator('.words .tool').click(), await card('Tess Arrow').locator('.looksbox').count()) === 0);
  if (!(await card('Hannah Weiss').locator('.looksbox').count())) await card('Hannah Weiss').locator('.words .tool').click();
  await card('Hannah Weiss').locator('.looksbox .tool', { hasText: 'Change' }).click();
  await page.fill('#lk-look', HANNAH.replace('dark brown curly', 'grey curly')); await page.click('.looksbox .primary');
  await g.tab('story'); await g.say('I think of Hannah');
  ok('the cast can be changed too, and the game master hears it everywhere', g.rules().includes('Looks: ' + HANNAH.replace('dark brown curly', 'grey curly')) && !g.rules().includes('Looks: ' + HANNAH));
  await g.tab('people');
  await g.shot('looks-people');
  await card('Hannah Weiss').locator('.looksbox .tool', { hasText: 'Back to the original' }).click();
  ok('and put back', (await g.saved()).contacts.find((p) => p.cast === 'hannah').look === HANNAH);
  ok('no sideways overflow (looks)', !(await g.overflow()));
  await g.ctx.close();

  // ---- a life with the player's own looks in free words ----
  const old = midgame({ settings: { tone: 'explicit', pics: 'all' } }); old.pc = Object.assign({}, old.pc, { picLook: 'woman in her thirties, red hair, round glasses' }); delete old.pc.wear;
  g = await world.open({ save: old }); page = g.page; await g.resume();
  const tools = () => page.textContent('#tools'), hint = page.locator('#tools button', { hasText: 'Fill it in' });
  ok('the story says what the record leaves open', /doesn’t say your skin, eyes, height, build and bust, so pictures of you guess/.test(await tools()), await tools());
  await g.tab('ledger'); await page.click('#mugBtn'); await still(page);
  ok('there is nothing to keep while the portrait is right', (await g.saved()).pc.portrait === 1 && !(await page.isVisible('#mugKeep')));
  await g.tab('story'); await hint.click();
  ok('one tap goes to the choices that are missing, and only those', await page.isVisible('#view-ledger') && J(await page.locator('#lookOpen select').evaluateAll((l) => l.map((x) => x.id))) === J(['gap-skin', 'gap-eyes', 'gap-tall', 'gap-build', 'gap-bust']) && await page.evaluate(() => document.activeElement.id) === 'gap-skin');
  ok('nothing is picked for the player', (await page.locator('#lookOpen select').evaluateAll((l) => l.map((x) => x.value))).every((v) => !v));
  await g.shot('looks-open');
  await page.selectOption('#gap-skin', 'fair skin'); await page.selectOption('#gap-bust', 'full bust');
  await page.evaluate(() => document.querySelector('#gap-skin').blur()); await page.locator('#lookOpen button').click();
  s = await g.saved();
  ok('what they pick joins the line', s.pc.picLook === 'woman in her thirties, red hair, round glasses, fair skin, full bust' && /Saved\./.test(await page.textContent('#lookNote')) && J(await page.locator('#lookOpen select').evaluateAll((l) => l.map((x) => x.id))) === J(['gap-eyes', 'gap-tall', 'gap-build']), s.pc.picLook);
  await page.selectOption('#gap-eyes', 'green'); await page.selectOption('#gap-tall', 'tall'); await page.selectOption('#gap-build', 'average'); await page.locator('#lookOpen button').click();
  s = await g.saved();
  ok('until nothing is open', s.pc.picLook === 'woman in her thirties, red hair, round glasses, fair skin, full bust, green eyes, tall, average build' && !(await page.isVisible('#lookOpen')) && !/Left open/.test(await page.textContent('#lookNote')), s.pc.picLook);
  ok('the portrait may show someone else now, and can be kept', /Keep it if it still fits/.test(await page.textContent('#mugNote')) && await page.isVisible('#mugKeep'));
  n = likes.length; m = images.length;
  next = gm('You wait.', shot('The protagonist waits by the door.', ['the protagonist'])); await g.tab('story'); ok('and the story no longer asks', !(await hint.count())); await g.say('I wait'); await still(page);
  ok('until then pictures go by the words alone, all of them', images.length === m + 1 && likes.length === n && /red hair, round glasses, fair skin, full bust, green eyes, tall, average build/.test(last(images).prompt), last(images).prompt);
  await g.tab('ledger'); await page.click('#mugKeep');
  ok('keeping it is one tap and costs nothing', (await g.saved()).faces.me === s.pc.picLook && !(await page.isVisible('#mugKeep')) && images.length === m + 1);
  await g.tab('story'); await g.say('I wait again'); await still(page);
  ok('and it is drawn from again', likes.length === n + 1 && last(likes).images.length === 1 && /fair skin, full bust/.test(last(likes).prompt));
  await page.evaluate(() => { document.querySelector('#lgLook').value = 'woman in her thirties, ' + 'a very long line about one scar, '.repeat(7); }); await g.tab('ledger'); await page.click('#lookSave');
  await page.selectOption('#gap-hair', 'black'); await page.selectOption('#gap-cut', 'wavy'); await page.selectOption('#gap-skin', 'light olive skin'); await page.locator('#lookOpen button').click();
  ok('a full line says so instead of dropping something', /no room left for that/.test(await page.textContent('#lookNote')) && !/olive/.test((await g.saved()).pc.picLook));
  await page.reload(); await g.resume(); await page.locator('#tools button', { hasText: 'Not now' }).click();
  ok('it can be put off', !(await hint.count())); await g.say('I wait once more'); await still(page);
  ok('for the rest of the visit', !(await hint.count()));
  await g.tab('more'); await page.locator('#mPics label', { hasText: 'Off' }).click(); await page.reload(); await g.resume();
  ok('and it isn’t asked when there are no pictures', !(await hint.count()));
  await g.ctx.close();

  await world.finish();
});
