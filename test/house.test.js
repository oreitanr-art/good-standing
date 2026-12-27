// The house itself: lives from another game stay out, how a life begins, the clock, what the hour does to the dice, who is never a partner and
// who isn't one yet, drink and sleep, the map, two perks, and a secret that shows nowhere.
const { start, run, gm, midgame, fixture, J, OUT } = require('./stand-in');
const fs = require('fs'), path = require('path');
const WEEKS = new Function(fs.readFileSync(path.join(__dirname, '../src/story/term.js'), 'utf8') + '\nreturn WEEKS;')();

run(async () => {
  let queue = [];
  const world = await start({ reply: () => (queue.length ? queue.shift() : gm('Snow on the roof.')) });
  const { ok, chats } = world;
  /* a life at a given scene, with these people in it and these words last on the page */
  const life = (scenes, contacts, text, more) => midgame(Object.assign({ world: { scenes, place: 'common', spot: 'The common room' }, contacts, log: [{ t: 'gm', id: 2, text }] }, more));
  const play = async (save) => { const g = await world.open({ save }); await g.resume(); return g; };
  const door = (g) => g.page.locator('#closeBtn');
  const chip = (g) => g.page.getAttribute('#clockChip', 'aria-label');
  const maya = { id: 'm1', name: 'Maya Serrano', cast: 'maya', trust: 4, pull: 5 };

  // ---- lives from elsewhere ----
  const old = fixture('save-build2.json'), theirs = { 'kingtide.save.v1': old, 'kingtide.venice': 'not-ours', 'goodstanding.save.v1': old, 'goodstanding.life.gold': old };
  let g = await world.open({}), page = g.page;
  await page.evaluate((d) => Object.keys(d).forEach((k) => localStorage.setItem(k, d[k])), theirs);
  await page.addInitScript(() => { window.__names = {}; ['getItem', 'setItem', 'removeItem'].forEach((f) => { const real = Storage.prototype[f]; Storage.prototype[f] = function (k) { window.__names[k] = 1; return real.apply(this, arguments); }; }); });
  await page.reload(); await page.waitForFunction(() => !document.querySelector('#newBtn').disabled);
  ok('the title says that older lives are still kept, and that this build can’t open them', /2 lives from the first starter, which played in another city, are still kept in this browser\. This build can’t open them/.test(await page.textContent('#titleNote')) && !(await page.isVisible('#contBtn')), await page.textContent('#titleNote'));
  const file = path.join(OUT, 'house-other-game.json'); fs.writeFileSync(file, old);
  await page.setInputFiles('#saveFile', file); await page.waitForFunction(() => /life from another game/.test(document.querySelector('#shelfTitle').textContent));
  ok('a life from another game is refused on the title, and it says why', await page.isVisible('#title') && (await g.saved()) === null);

  // ---- a life from the front door ----
  await page.click('#newBtn');
  ok('a life can’t open with Dot, or with Imogen', (await page.locator('.meetcard').count()) === 9 && (await page.locator('#meet-dot, #meet-imogen').count()) === 0);
  await page.fill('#pcName', 'Dov Harrow'); await page.check('#hook-box', { force: true }); await page.locator('input[name="origin"][value="transfer"]').check({ force: true });
  queue = [gm('The box on the stairs says PROPS. It isn’t yours. Maya Serrano is already halfway down, holding a crown.', { state: { location: { place: 'common', spot: 'The main stairs' }, job: { title: 'The wrong box', objective: 'Get every prop back before Amber counts them', status: 'active' }, contacts_add: [{ name: 'Maya Serrano' }] } })];
  await page.click('#beginBtn'); await g.ready();
  ok('the opening is the one that was picked, and the rumour comes with the perk', /Opening premise: Move-in day at Marchbanks House/.test(g.last()) && /why the character left the last place/.test(g.last()) && (await g.saved()).pc.rumour === 1);
  ok('the game master knows the house, the ten and who is off limits', ['Maya Serrano', 'Lexi Hale', 'Riley', 'Sofia', 'Hannah Weiss', 'Amber Colley', 'Zoe Tran', 'Imogen Crane', 'Theo Marchetti', 'Dot Marchbanks'].every((n) => g.rules().includes(n)) && /Dot Marchbanks is off limits, always/.test(g.rules()) && /Imogen Crane is off limits while the file/.test(g.rules()) && /- quorum: the Quorum\.[^\n]*Locked and out of use before week 4/.test(g.rules()));
  ok('and the hour, but nothing of the weeks to come', /Week 1 of 12, “[^”]+”\. Midweek, day/.test(g.last()) && g.rules().concat(g.last()).includes(WEEKS[0].clause) && !WEEKS.slice(1).some((w) => g.rules().concat(g.last()).includes(w.clause)), g.last().slice(0, 700));
  queue = [gm('Amber Colley comes round the corner with a clipboard. “Is that crown on the inventory?”')]; await g.say('I pick up the moustaches');
  queue = [gm('“She means me,” somebody says from the doorway, and goes pink. Lexi Hale, by the name on her box.')]; await g.say('I say it is a long story');
  ok('three people met, the way they walked in', J((await g.saved()).contacts.map((p) => [p.cast, p.age])) === J([['maya', 23], ['amber', 26], ['lexi', 22]]), (await g.saved()).contacts.map((p) => p.cast));
  await g.tab('people'); await page.waitForFunction(() => [...document.querySelectorAll('.who img')].every((i) => i.complete && i.naturalWidth > 0)); await g.shot('house-three-met');
  ok('Imogen isn’t in town yet, and can’t be sent for', /Arrives in week 5/.test(await page.textContent('.unmet:has-text("Imogen Crane")')) && await page.locator('.unmet:has-text("Imogen Crane") button').isDisabled());
  queue = [gm('Somebody says that Imogen Crane is on her way.', { state: { contacts_add: [{ name: 'Imogen Crane' }] } })]; await g.tab('story'); await g.say('I ask who is coming');
  ok('not by a slip of the game master either', (await g.saved()).contacts.length === 3);
  const kept = await g.saved();
  await g.tab('more'); await page.setInputFiles('#saveFile', file); await page.waitForFunction(() => /life from another game/.test(document.querySelector('#saveNote').textContent));
  ok('the other game’s life is refused under More too, and nothing changes', J((await g.saved()).log) === J(kept.log) && (await g.saved()).gid === kept.gid);
  await page.click('#wipeAsk'); await page.click('#wipeYes'); await page.waitForFunction(() => !document.querySelector('#title').hidden && !document.querySelector('#newBtn').disabled);
  const names = await page.evaluate(() => Object.keys(window.__names));
  ok('ending a life leaves the older ones as they were, to the letter', J(await page.evaluate((k) => k.map((x) => localStorage.getItem(x)), Object.keys(theirs))) === J(Object.values(theirs)));
  ok('and the page asks for no name but this game’s own', names.length > 5 && names.every((k) => k.startsWith('goodstanding.')) && J(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))) === J(['goodstanding']), names);
  fs.rmSync(file); await g.ctx.close();

  // ---- the clock ----
  g = await play(life(0, [maya], 'Maya Serrano looks up.')); page = g.page;
  const hours = [await chip(g)];
  for (let i = 0; i < 5; i++) { await g.say('I wait'); hours.push(await chip(g)); }
  ok('two scenes to an hour', J(hours.map((h) => h.replace(/^Week 1\. |\. Open the campus$/g, ''))) === J(['Midweek, day', 'Midweek, day', 'Midweek, evening', 'Midweek, evening', 'Midweek, late', 'Midweek, late']), hours);
  ok('the story says so when it changes, and the game master is told', /Evening\. The lamps come on/.test(await g.story()) && /Late\. The sensible ones have gone to bed/.test(await g.story()) && /\[EVENT\] The hour has changed: midweek, late/.test(g.last()));
  queue = [gm('Maya Serrano waves you over.', { private: 'Maya Serrano' })]; await g.say('I wave');
  const at = (await g.saved()).world.scenes; await door(g).click(); await g.ready();
  for (let i = 0; i < 3; i++) { await page.click('[data-pace="linger"]'); await g.ready(); }
  ok('behind a closed door it stands still', (await g.saved()).world.scenes === at && (await g.saved()).scene.beats === 4 && !/Week 1 of 12/.test(g.rules() + g.last()));
  await page.click('#cutBtn'); await g.ready();
  ok('and goes on after it', (await g.saved()).world.scenes === at + 1);
  await g.ctx.close();
  g = await play(life(11, [], 'The last hour of the week.')); await g.say('I go to bed');
  ok('a new week says what the charter says now', /^Week 2\. Midweek, day/.test(await chip(g)) && (await g.story()).includes('The charter says: ' + WEEKS[1].clause.replace(/\.$/, '')), await chip(g));
  await g.say('I read it'); ok('and the game master hears of it', g.last().includes('Now in force: ' + WEEKS[1].clause) && !WEEKS.slice(2).some((w) => g.last().includes(w.clause)));
  await g.ctx.close();
  g = await play(life(143, [], 'The last hour of the term.')); await g.say('I lock the door'); await g.say('I unlock it');
  ok('after the twelfth week the term is over and the life goes on', /The term is over/.test(await g.story()) && /The term is over, and nothing more is on the calendar/.test(g.last()) && (await g.saved()).world.scenes === 145);
  await g.ctx.close();

  // ---- the dice ----
  const roll = async (scenes, kind, place, shot) => {
    const m = await world.open({ save: life(scenes, [], 'A trellis, and a window above it.', { world: { scenes, place: place || 'common', spot: '' }, pending: { stat: 'nerve', kind, risk: 'standard', bonus: 0, label: 'Climb the trellis' } }) });
    await m.page.waitForFunction(() => !document.querySelector('#contBtn').disabled); await m.page.click('#contBtn'); await m.page.waitForSelector('#rollBtn');
    if (shot) await m.shot(shot);
    const said = (await m.page.locator('.docket .mods li').allTextContents()).join(', '), card = await m.page.getAttribute('.docket', 'class'), hour = await chip(m);
    await m.page.click('#rollBtn'); await m.ready();
    const e = (await m.saved()).log.find((x) => x.t === 'roll'), out = { said, card, hour, adds: e.total - e.d1 - e.d2, told: m.last() };
    await m.ctx.close(); return out;
  };
  const big = await roll(46, 'mischief', '', 'house-big-night'), day = await roll(6, 'mischief'), bigFocus = await roll(46, 'focus'), dayFocus = await roll(6, 'focus'), plain = await roll(46, 'plain'), steam = await roll(2, 'mischief', 'bathhouse');
  ok('mischief gets +2 on a big night', big.said === 'Nerve +4, Mischief on a big night +2' && big.adds === 6 && /^Week 4\. Big night\./.test(big.hour) && /\bmischief\b/.test(big.card) && /Mischief on a big night \+2/.test(big.told), big);
  ok('and −1 by day', day.said === 'Nerve +4, Mischief by day −1' && day.adds === 3, day);
  ok('careful work goes the other way', bigFocus.adds === 2 && /\bfocus\b/.test(bigFocus.card) && dayFocus.adds === 4, [bigFocus, dayFocus]);
  ok('the hour does nothing to an ordinary roll', plain.said === 'Nerve +4' && plain.adds === 4, plain);
  ok('the bathhouse plays later than the clock says', steam.said === 'Nerve +4, Mischief late at night +1' && steam.adds === 5, steam);

  // ---- who is never a partner, and who isn't one yet ----
  const dot = { id: 'd1', name: 'Dot Marchbanks', cast: 'dot', partner: 'yes', age: 40, trust: 5, pull: 5 }, imogen = { id: 'i1', name: 'Imogen Crane', cast: 'imogen', trust: 5, pull: 5 };
  const pulls = async (m) => (await m.saved()).contacts.map((p) => p.pull);
  g = await play(life(60, [dot, imogen], 'Dot Marchbanks and Imogen Crane look up.', { offer: 'd1', flags: { fileHandedOver: true } })); page = g.page;
  ok('neither is offered, whatever the file says', (await door(g).count()) === 0);
  for (const who of ['Dot Marchbanks', 'Imogen Crane']) {
    queue = [gm(who + ' looks at you.', { private: who, people: [{ name: who, pull: 1, why: 'You smiled' }] })]; await g.say('I smile at ' + who);
    ok('nor when the game master says so: ' + who, (await door(g).count()) === 0 && (await g.saved()).offer === '');
  }
  ok('Dot is never drawn to anyone, and Imogen only so far', J(await pulls(g)) === J([0, 2]) && (await g.saved()).flags.fileHandedOver === false && (await g.saved()).contacts[0].age === 71, await pulls(g));
  await g.tab('people'); ok('Dot’s card says nothing of that kind', !/between you|noticed you|wants you/.test(await page.textContent('.who:has-text("Dot Marchbanks")')));
  await g.ctx.close();
  const turn = (how) => life(60, [Object.assign({}, imogen, { pull: 2, arc: { on: 1, since: 55, done: [{ how: 'well', why: '' }, { how: 'open', why: '' }] } })], 'Imogen Crane closes the file.', { chronicle: [how] });
  for (const how of ['badly', 'well']) {
    g = await play(turn(how));
    queue = [gm('Imogen Crane looks at the file.', { private: 'Imogen Crane', people: [{ name: 'Imogen Crane', trust: 0, turn: how, why: 'You asked her what she wanted' }] })]; await g.say('I ask what she wants');
    ok(how === 'well' ? 'once she signs it over it is up to her' : 'if that goes badly the file stays hers, and so does the line', how === 'well' ? (await g.saved()).flags.fileHandedOver && /Imogen has handed over the file/.test(await g.story()) && !/Imogen Crane is off limits/.test((await g.say('I wait'), g.rules())) : !(await g.saved()).flags.fileHandedOver && (await door(g).count()) === 0);
    if (how === 'well') { queue = [gm('Imogen Crane folds a towel, twice.', { private: 'Imogen Crane' })]; await g.say('I hold the door'); ok('and only then can the two of you be alone', /Be alone with Imogen/.test(await g.page.textContent('#closer'))); }
    await g.ctx.close();
  }
  g = await play(life(107, [imogen], 'Imogen Crane closes the file.'));
  const early = (await g.saved()).flags.fileHandedOver; await g.say('I say good night');
  ok('by week ten it has left her hands anyway', !early && (await g.saved()).flags.fileHandedOver === true && /^Week 10/.test(await chip(g)), await chip(g));
  await g.ctx.close();

  // ---- drink, and sleep ----
  g = await play(life(20, [maya], 'Maya Serrano looks up.')); page = g.page;
  ok('sober, she can be asked', /Be alone with Maya/.test(await page.textContent('#closer')));
  queue = [gm('Maya finishes the bottle.', { private: 'Maya Serrano', state: { drunk: ['Maya Serrano'] } })]; await g.say('I pour');
  let n = 0; while (n < 8 && !(await door(g).count())) { n++; queue = [gm('Maya smiles at you. ' + n, { private: 'Maya Serrano' })]; if (n === 1) { await g.say('I sit down'); ok('drunk, she can’t, and the game master is told', (await door(g).count()) === 0 && (await g.saved()).offer === '' && /"for_now":"Drunk or asleep\./.test(g.last()) && /"drunk_or_asleep":"Maya Serrano\. Until it has worn off/.test(g.last()), g.last().slice(-900)); } else await g.say('I sit up'); }
  ok('it wears off after three scenes, the one she drank in included', n === 2, n);
  queue = [gm('Maya takes the glass out of your hand.', { private: 'Maya Serrano', state: { drunk: ['the protagonist'] } })]; await g.say('I drink the rest');
  ok('it is the same when the player is the drunk one', (await door(g).count()) === 0 && (await g.saved()).offer === '');
  await g.ctx.close();
  g = await play(life(20, [Object.assign({}, maya)], 'Maya Serrano looks up.', { pc: Object.assign({}, midgame().pc, { energy: 2 }) }));
  queue = [gm('You sit down on the stairs. Maya sits down too.', { private: 'Maya Serrano', state: { energy: -3 } })]; await g.say('I carry one more box');
  ok('out of energy is asleep, and asleep is a closed door', (await g.saved()).pc.energy === 0 && (await door(g).count()) === 0 && /You’re asleep before you decide to be/.test(await g.story()));
  queue = [gm('Morning. Maya has drawn a moustache on you.')]; await g.say('I wake up');
  ok('nothing is done to them, and they wake with some of it back', /Nothing is done to them and nobody takes advantage/.test(g.last()) && (await g.saved()).pc.energy === 3 && !(await g.saved()).flags.down);
  await g.ctx.close();
  g = await play(life(20, [], 'The stairs again.', { pc: Object.assign({}, midgame().pc, { origin: 'late', energy: 2 }) }));
  queue = [gm('Your knees have a word with you.', { state: { energy: -3 } })]; await g.say('I carry one more box'); const once = (await g.saved()).pc.energy;
  queue = [gm('So do your elbows.', { state: { energy: -3 } })]; await g.say('And another');
  ok('someone who came back late stops at one, once a week', once === 1 && (await g.saved()).pc.energy === 0, [once, (await g.saved()).pc.energy]);
  await g.ctx.close();

  // ---- two of them have names that are ordinary words ----
  g = await play(life(20, [{ id: 'a1', name: 'Amber Colley', cast: 'amber', trust: 5, pull: 5 }], 'An amber light goes on in the hall. A dot of snow melts on the sill.'));
  ok('an amber light isn’t Amber', (await door(g).count()) === 0);
  queue = [gm('There is a dot of paint on the banister, and amber resin under it.')]; await g.say('I look closer');
  ok('somebody who is only on her way can’t be asked yet', (await g.saved()).events.some((e) => /Amber Colley/.test(e)) && (await door(g).count()) === 0, (await g.saved()).events);
  ok('and a dot of paint isn’t Dot', (await g.saved()).contacts.length === 1 && (await door(g).count()) === 0);
  queue = [gm('Amber ticks a box. Dot puts the kettle on.')]; await g.say('I say good morning');
  ok('they are when they walk in', (await g.saved()).contacts.map((p) => p.cast).join() === 'amber,dot' && /Be alone with Amber/.test(await g.page.textContent('#closer')));
  await g.ctx.close();

  // ---- the map ----
  const doors = async (scenes, origin) => {
    const m = await play(life(scenes, [], 'You look round.', { pc: Object.assign({}, midgame().pc, { origin }) })); await m.tab('campus');
    const said = await m.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#view-campus li[data-place]')].map((li) => [li.dataset.place, li.querySelector('span').textContent])));
    if (scenes === 46) { await m.shot('house-campus'); ok('no sideways overflow (campus)', !(await m.overflow())); }
    await m.ctx.close(); return said;
  };
  const first = await doors(0, 'late'), fourthDay = await doors(36, 'late'), fourthNight = await doors(46, 'late'), reader = await doors(46, 'final');
  ok('every place is on it, and where you are', Object.keys(first).length === 12 && first.common === 'You are here' && first.greenhouse === 'Open', first);
  ok('the Quorum is locked before week four, and shut by day after that', first.quorum === 'Locked' && fourthDay.quorum === 'Shut now' && fourthNight.quorum === 'Open', [first.quorum, fourthDay.quorum, fourthNight.quorum]);
  ok('the stacks shut late, except to a final-year with a reader’s card', first.stacks === 'Open' && fourthNight.stacks === 'Shut now' && reader.stacks === 'Open', [first.stacks, fourthNight.stacks, reader.stacks]);

  // ---- the narrowest phones ----
  const cut = (m, where) => m.page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent && !e.closest('.strip, .meet, .suggest') && e.getBoundingClientRect().right > innerWidth + .5).map((e) => (e.className || e.tagName) + ': ' + (e.textContent || '').trim().slice(0, 30)), where);
  g = await world.open({ save: life(46, [maya], 'Maya Serrano looks up.', { pc: Object.assign({}, midgame().pc, { cash: 12480 }) }), viewport: { width: 320, height: 640 } }); await g.resume();
  ok('nothing is cut off at the edge of a narrow phone, a full purse included', J(await cut(g, 'header.top *, #view-story *')) === J([]) && (await g.page.textContent('header.top .cash')).includes('12480'), await cut(g, 'header.top *, #view-story *'));
  for (const t of ['people', 'ledger', 'campus', 'more']) { await g.tab(t); ok('nor on ' + t, J(await cut(g, '#view-' + t + ' *')) === J([]), await cut(g, '#view-' + t + ' *')); }
  await g.ctx.close();
  g = await world.open({ viewport: { width: 320, height: 640 } }); await g.page.click('#newBtn');
  ok('nor on the form', J(await cut(g, '#create *')) === J([]), await cut(g, '#create *'));
  await g.ctx.close();

  // ---- the secret ----
  const told = {};
  for (const k of ['amber', 'sofia', 'theo']) {
    const n0 = chats.length; g = await play(life(100, ['amber', 'sofia', 'theo'].map((c, i) => ({ id: 'l' + i, name: { amber: 'Amber Colley', sofia: 'Sofia', theo: 'Theo Marchetti' }[c], cast: c, trust: 2, pull: 1 })), 'Amber Colley, Sofia and Theo Marchetti argue about the soup.', { secret: k }));
    await g.say('I ask who has been talking'); let shown = '';
    for (const t of ['story', 'people', 'ledger', 'campus', 'more']) { await g.tab(t); shown += await g.page.textContent('#view-' + t); }
    ok('kept in the save: ' + k, (await g.saved()).secret === k);
    told[k] = J(chats.slice(n0).map((c) => c.messages)) + shown; await g.ctx.close();
  }
  ok('who the leak is changes not a word of what is sent or shown', told.amber === told.sofia && told.sofia === told.theo && told.amber.length > 5000);

  await world.finish();
});
