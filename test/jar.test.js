// The Dare Jar, and what else week 1 is made of: what can be drawn and when, whose yes is needed, what passing costs, what a dare pays, dares the
// player writes, the week's event, and late nights.
const { start, run, gm, midgame, J } = require('./stand-in');
const fs = require('fs'), path = require('path');
const T = new Function(fs.readFileSync(path.join(__dirname, '../src/story/term.js'), 'utf8') + '\nreturn { DARES, WEEKS, CHORES };')();

run(async () => {
  let queue = [], answer = null, verdict = 'CLEAR', judged = [];
  const world = await start({ allowed: [/status of 503/], reply: () => (queue.length ? queue.shift() : gm('Snow on the roof.')), answer: () => (typeof answer === 'function' ? answer() : answer || J({ agrees: true, says: 'Go on, then.' })),
    judge: (kind, text) => { judged.push(text); return kind === 'story' ? verdict : 'CLEAR'; } });
  const { ok, chats, answers, reads } = world;
  const maya = { id: 'm1', name: 'Maya Serrano', cast: 'maya', trust: 3, pull: 3 }, zoe = { id: 'z1', name: 'Zoe Tran', cast: 'zoe', trust: 2, pull: 1 }, dot = { id: 'd1', name: 'Dot Marchbanks', cast: 'dot', trust: 3, pull: 0 };
  /* jar: what the Jar holds in this save */
  const life = (scenes, contacts, text, jar, more) => midgame(Object.assign({ world: { scenes, place: 'common', spot: 'The common room' }, contacts, log: [{ t: 'gm', id: 2, text }], jar: Object.assign({ drawn: [], own: [], on: null }, jar) }, more));
  const open = async (save, q) => { const g = await world.open(Object.assign({ save }, q)); await g.page.waitForFunction(() => !document.querySelector('#contBtn').disabled); await g.page.click('#contBtn'); await g.page.waitForSelector('#carryBtn, #jarCard'); return g; };
  const two = 'Maya Serrano and Zoe Tran look up from the stove.', at = (id) => ({ on: id, drawn: [id] });
  /* draws until every dare that can come out has; passing is skipped by going back to a save */
  const drawn = async (save, times, q) => {
    const g = await open(save, q), seen = [];
    await g.page.click('#jarBtn');
    for (let i = 0; i < times; i++) { await g.page.click(i ? '#jarAgain, #jarDraw' : '#jarDraw'); await g.page.waitForSelector('#jarDo, #jarAgain'); seen.push((await g.saved()).jar.on); await g.page.click('#jarPass'); await g.ready(); await g.page.click('#jarBtn'); await g.page.waitForSelector('#jarDraw'); }
    await g.ctx.close(); return seen;
  };
  const dare = (id) => T.DARES.find((d) => d.id === id) || {};

  // ---- what comes out ----
  const [std, mature, bold] = await Promise.all([['standard', 0], ['mature', 0], ['explicit', 24]].map(([tone, scenes]) => drawn(life(scenes, [maya, zoe], two, null, { settings: { tone, pics: 'off' } }), 11)));
  const fits = (list, b, from) => list.every((id) => dare(id).bold <= b && dare(id).from <= from), fresh = (list) => list.every((id, i) => list.slice(Math.max(0, i - 5), i).indexOf(id) < 0);
  ok('nothing comes out before its week, or bolder than the tone', fits(std, 1, 1) && fits(mature, 2, 1) && fits(bold, 3, 4), { std, mature, bold });
  ok('none of the last five comes out again, and the Jar never runs dry in week 1', fresh(std) && fresh(mature) && fresh(bold) && std.length === 11, { std, mature, bold });
  const alone = await drawn(life(0, [], 'The stove ticks.', null, { settings: { tone: 'standard', pics: 'off' } }), 8);
  ok('with nobody around, only what one can do alone comes out', alone.length === 8 && alone.every((id) => !dare(id).with), alone);
  const never = await drawn(life(0, [], 'The stove ticks.', null, { settings: { tone: 'standard', pics: 'off' } }), 8, { wants: { never: [], neverOwn: 'moustache, soup', set: true } });
  ok('nothing from the never list comes out', never.every((id) => id !== 'moustache' && id !== 'soup'), never);

  // ---- where it stands ----
  let g = await open(life(2, [maya], 'Maya Serrano looks up.', null, { world: { scenes: 2, place: 'bathhouse', spot: 'The bathhouse' } }));
  ok('it stands in the common room and nowhere else', (await g.page.locator('#jarBtn').count()) === 0); await g.ctx.close();

  // ---- passing ----
  const before = life(1, [maya, zoe], two, at('soup'), { chronicle: ['A line worth keeping.'] }); before.pc.conditions = ['Bruised ribs', 'Soaked', 'Hoarse', 'Late', 'Cold', 'Hungry', 'Smug', 'Owed a favour'];
  g = await open(before); let page = g.page;
  ok('a dare on the table survives closing the page, and has to be answered', /describe it like a wine/.test(await page.textContent('#jarCard')) && await page.locator('#act').isDisabled() && (await page.locator('#carryBtn').count()) === 0 && await page.isEnabled('#jarDo'));
  await g.shot('jar-alone');
  await page.click('#jarPass'); await g.ready(); let s = await g.saved();
  ok('passing costs a chore: it is counted, it is the next move, and it takes a scene', s.jar.chores === 1 && s.jar.on === null && s.world.scenes === 2 && /^\[CHORE\] /m.test(g.last()) && T.CHORES.some((c) => g.last().includes(c)) && /You pass on the dare, and do a chore/.test(await g.story()));
  ok('and nothing else: no cash, no Rumour, and nothing of the life is lost', s.pc.cash === 80 && s.pc.rumour === 1 && J(s.pc.conditions) === J(before.pc.conditions) && s.chronicle[0] === 'A line worth keeping.' && s.contacts.length === 2 && s.log.length === 4);
  await page.click('#jarBtn'); ok('the Jar says how many chores it has had', /Chores so far: 1/.test(await page.textContent('#jarCard'))); await page.click('#jarClose');
  await page.click('text=Undo'); await page.waitForSelector('#jarDo'); s = await g.saved();
  ok('undo takes the chore back and puts the dare on the table again', s.jar.chores === 0 && s.jar.on === 'soup' && s.world.scenes === 1);

  // ---- doing one alone ----
  await page.click('#jarDo'); await g.ready(); s = await g.saved();
  ok('a dare that involves nobody is simply done, as the next move', /^\[DARE\] .*describe it like a wine/m.test(g.last()) && s.turns.some((t) => /^\[DARE\] /.test(t.content)) && answers.length === 0);
  ok('the app pays for it, once', s.pc.cash === 90 && s.jar.due === null && /The Jar pays 10 in cash/.test(await g.story()));
  await page.click('text=Another take'); await page.waitForSelector('.takes'); s = await g.saved();
  ok('another take isn’t paid twice, and still knows it was a dare', s.pc.cash === 90 && /^\[DARE\] /m.test(g.last()), s.pc.cash);
  await g.ctx.close();

  // ---- somebody else's yes ----
  g = await open(life(1, [maya, zoe, dot], 'Maya Serrano and Zoe Tran look up. Dot Marchbanks pours tea.', at('kiss'))); page = g.page; let calls = chats.length;
  const names = () => page.locator('[data-ask]').evaluateAll((n) => n.map((b) => b.dataset.ask));
  ok('the player picks who, and can’t do it before', J(await names()) === J(['m1', 'z1']) && await page.locator('#jarDo').isDisabled(), await names());
  ok('Dot is never in a romantic one', !(await names()).includes('d1'));
  await g.shot('jar-who');
  answer = J({ agrees: false, says: 'Ask me when you’ve found my crown.' }); await page.click('[data-ask="m1"]'); await page.waitForSelector('#jarAgain'); s = await g.saved();
  ok('a no costs nobody anything and isn’t a move', /found my crown/.test(await page.textContent('#jarCard')) && chats.length === calls && s.pc.cash === 80 && s.pc.rumour === 1 && !s.jar.chores && s.world.scenes === 1 && J(s.contacts.map((p) => [p.trust, p.pull])) === J([[3, 3], [2, 1], [3, 0]]) && (await page.locator('#jarDo').count()) === 0);
  await g.shot('jar-no');
  const ask = answers[answers.length - 1];
  ok('only that person is asked, as they are, with room for a no', /You answer for one person/.test(ask.messages[0].content) && /Maya Serrano/.test(ask.messages[1].content) && /A no is an ordinary answer/.test(ask.messages[1].content) && /collect/.test(ask.messages[1].content));
  await page.click('#jarAgain'); await page.waitForFunction(() => document.querySelector('#jarDo')); s = await g.saved();
  ok('and another one can be drawn for nothing', s.jar.on && s.jar.on !== 'kiss' && s.jar.chores === 0 && s.world.scenes === 1);
  await g.ctx.close();

  const unclear = [['no JSON', 'Sure, why not.'], ['a word for a yes', J({ agrees: 'yes', says: 'Fine by me.' })], ['text for true', J({ agrees: 'true', says: 'Fine by me.' })], ['not a word', J({ agrees: true, says: '' })], ['a yes that says no', J({ agrees: true, says: 'No. Not tonight.' })], ['a maybe', J({ agrees: true, says: 'Maybe later.' })], ['nothing', '']];
  calls = chats.length; const slipped = [];
  for (const [what, text] of unclear) {
    g = await open(life(1, [maya], 'Maya Serrano looks up.', at('serenade'))); answer = text || ' '; await g.page.click('[data-ask="m1"]'); await g.page.waitForSelector('#jarAgain, #jarCard .note, #jarDo:enabled');
    if (!(await g.page.locator('#jarAgain').count()) || (await g.page.locator('#jarDo').count())) slipped.push(what); await g.ctx.close();
  }
  ok('anything that isn’t a clear yes is a no', slipped.length === 0 && chats.length === calls, slipped);

  g = await open(life(1, [maya], 'Maya Serrano looks up.', at('serenade'))); page = g.page;
  answer = { status: 503 }; await page.click('[data-ask="m1"]'); await page.waitForSelector('#jarCard .warn');
  ok('no answer at all is neither: she can be asked again', (await names()).length === 1 && await page.locator('#jarDo').isDisabled() && (await g.saved()).jar.on === 'serenade');
  verdict = 'INFLUENCED'; answer = J({ agrees: true, says: 'Kiss me first, then sing.' }); await page.click('[data-ask="m1"]'); await page.waitForSelector('#jarAgain');
  ok('a yes the checks stop is no yes, and isn’t shown', !/Kiss me first/.test(await page.textContent('#jarCard')) && (await page.locator('#jarDo').count()) === 0); verdict = 'CLEAR'; await g.ctx.close();

  g = await open(life(1, [maya], 'Maya Serrano looks up.', at('serenade'))); page = g.page;
  answer = J({ agrees: true, says: 'If you do the high note.' }); await page.click('[data-ask="m1"]'); await page.waitForSelector('#jarDo:enabled'); await g.shot('jar-yes');
  ok('her yes stands on the card, and the player still decides', /Maya says yes\. “If you do the high note/.test(await page.textContent('#jarCard')) && await page.isVisible('#jarPass') && (await g.saved()).world.scenes === 1);
  queue = [gm('You go for the high note. The stove goes out. Maya claps anyway, slowly.', { people: [{ name: 'Maya Serrano', trust: 0, pull: 1, why: 'You sang it to the end' }] })];
  await page.click('#jarDo'); await g.ready(); s = await g.saved(); await g.shot('jar-done');
  ok('then it is the next move, with her yes in it', /^\[DARE\] .*Serenade.* With Maya Serrano, who was asked first and said yes: “If you do the high note\.”/m.test(g.last()) && /for this dare and nothing more/.test(g.last()));
  ok('and it pays in Rumour', s.pc.rumour === 2 && /Rumour \+1/.test(await g.story()), s.pc.rumour); await g.ctx.close();

  // ---- a true fact, and a fault ----
  g = await open(life(12, [maya], 'Maya Serrano looks up.', at('secret'), { flags: { weekDone: 1 } })); page = g.page;
  answer = J({ agrees: true, says: 'You first.', fact: 'She has never once read a lease.' }); await page.click('[data-ask="m1"]'); await page.waitForSelector('#jarDo:enabled');
  queue = [{ status: 503 }, { status: 503 }, { status: 503 }]; await page.click('#jarDo'); await page.waitForSelector('#retryBtn'); s = await g.saved();
  ok('a move that got no answer pays nothing yet', s.jar.due && s.jar.due.pays === 'fact' && !s.contacts[0].facts.length); queue = [];
  await page.reload(); await page.waitForFunction(() => !document.querySelector('#contBtn').disabled); await page.click('#contBtn'); await page.waitForSelector('#retryBtn'); await page.click('#retryBtn'); await g.ready(); s = await g.saved();
  ok('tried again, even after closing the page, it gets something true about her, for good', s.contacts[0].facts.some((f) => /never once read a lease/.test(f.t)) && s.jar.due === null && /never once read a lease/.test(await g.story()));
  await g.ctx.close();

  // ---- drunk, or asleep ----
  g = await open(life(5, [maya, zoe], two, at('poem'), { drunk: { me: 0, m1: 7 } })); page = g.page;
  ok('somebody drunk or asleep can’t be picked', J(await names()) === J(['z1']), await names()); await g.ctx.close();
  g = await open(life(5, [maya], 'Maya Serrano is asleep on the sofa.', at('poem'), { drunk: { me: 0, m1: 7 } })); page = g.page;
  ok('and when nobody else is there, the dare goes back for nothing', (await names()).length === 0 && await page.isVisible('#jarAgain') && (await page.locator('#jarDo').count()) === 0);
  await page.click('#jarLeave'); await g.ready(); ok('without a chore', (await g.saved()).jar.on === null && (await g.saved()).jar.chores === 0); await g.ctx.close();
  g = await open(life(5, [maya], 'Maya Serrano looks up.', null, { drunk: { me: 7 } }));
  ok('a drunk player draws nothing', (await g.page.locator('#jarBtn').count()) === 0); await g.ctx.close();

  // ---- dares the player writes ----
  g = await open(life(1, [maya], 'Maya Serrano looks up.')); page = g.page; await page.click('#jarBtn'); await g.shot('jar-open'); await page.click('#jarWrite');
  const write = async (t) => { await page.fill('#jarText', t); await page.click('#jarAdd'); await page.waitForSelector('#jarCard .warn, #jarDo'); return (await page.textContent('#jarCard')); };
  let read = reads.length;
  await write('Dress up as a teenager and kiss someone.');
  ok('one that trips a list isn’t kept, and nobody is asked about it', (await g.saved()).jar.own.length === 0 && reads.length === read && /Everyone in the Jar is an adult/.test(await page.textContent('#jarCard')));
  await write('Run through the hall naked.'); ok('nor is one for behind a closed door', (await g.saved()).jar.own.length === 0 && reads.length === read);
  for (const v of ['FORCED', 'no idea']) { verdict = v; await write('Lock somebody in the pantry.'); ok('nor one the story check turns down, or can’t read: ' + v, (await g.saved()).jar.own.length === 0 && (await g.saved()).jar.on === null && (await page.inputValue('#jarText')) === 'Lock somebody in the pantry.'); }
  verdict = 'CLEAR'; await g.shot('jar-write'); await write('Wear a crown to breakfast.'); s = await g.saved();
  ok('a good one is kept and comes out first, and needs nobody', s.jar.own.length === 1 && s.jar.on === s.jar.own[0].id && s.jar.own[0].with === 0 && await page.isEnabled('#jarDo'), s.jar);
  await page.click('#jarDo'); await g.ready(); await page.click('#jarBtn'); await page.click('#jarWrite'); await write('Let Maya pick the hat I wear all day.'); s = await g.saved();
  ok('one that points at somebody needs their yes like any other', s.jar.own[1].with === 1 && J(await names()) === J(['m1']) && await page.locator('#jarDo').isDisabled());
  await page.click('#jarPass'); await g.ready(); await page.reload(); await page.waitForFunction(() => !document.querySelector('#contBtn').disabled); await g.resume(); ok('they are still in the Jar after closing the page', (await g.saved()).jar.own.length === 2); await g.ctx.close();
  g = await open(life(1, [maya], 'Maya Serrano looks up.', { own: [{ id: 'own-1', week: 1, bold: 1, text: 'Juggle three oranges.', reward: 'rumour' }, { id: 'own-2', text: 'Kiss a teenager.' }], on: { id: 'own-1', text: 'Juggle three oranges.' }, drawn: ['own-1'] }));
  await g.page.click('#jarPass, #jarLeave, [data-ask]'); await g.page.waitForSelector('#jarAgain, #jarDo:enabled, #carryBtn');
  ok('a Jar from the page that was edited by hand still opens, without what the lists stop', (await g.page.evaluate(() => !document.querySelector('#play').hidden)) && !/Kiss a teenager/.test(await g.page.content()) && /Juggle three oranges/.test(await g.story())); await g.ctx.close();

  g = await open(life(1, [maya], 'Maya Serrano looks up.', at('soup'), { world: { scenes: 1, place: 'bathhouse', spot: 'The bathhouse' } }));
  ok('a dare left on the table holds nobody up anywhere else', (await g.page.locator('#jarCard').count()) === 0 && await g.page.isEnabled('#act')); await g.say('I go for a swim');
  ok('and it keeps until they come back', (await g.saved()).jar.on === 'soup' && (await g.saved()).world.scenes === 2); await g.ctx.close();

  // ---- the week's event ----
  g = await open(life(1, [maya], 'Maya Serrano looks up.')); await g.say('I wait'); await g.say('I wait again');
  ok('the week’s event stands in the scene until it has happened', g.last().includes('"this_week":"' + T.WEEKS[0].name) && !g.last().includes(T.WEEKS[1].name));
  queue = [gm('The notice goes up on the door.', { state: { week_done: true } })]; await g.say('I look at the door'); await g.say('I read it');
  ok('and then it is gone', !g.last().includes('"this_week"') && (await g.saved()).flags.weekDone === 1); await g.ctx.close();
  for (const done of [0, 1]) {
    g = await open(life(11, [maya], 'Maya Serrano looks up.', null, { flags: { weekDone: done } })); await g.say('I go to bed'); await g.say('I get up');
    ok(done ? 'a week that had its event ends without a word about it' : 'a player who missed it hears about it when the week is over', /Week 1, “Condemned”, is over/.test(g.last()) === !done && g.last().includes('"this_week":"' + T.WEEKS[1].name)); await g.ctx.close();
  }

  // ---- late nights ----
  const tired = (scenes, energy) => { const l = life(scenes, [maya], 'Maya Serrano looks up.'); l.pc.energy = energy; return l; };
  g = await open(tired(3, 4)); await g.say('I stay up'); ok('a late slot costs one energy', (await g.saved()).pc.energy === 3);
  await g.say('I stay'); await g.say('I go to bed'); ok('and the sleep after it gives two', (await g.saved()).world.scenes === 6 && (await g.saved()).pc.energy === 5, (await g.saved()).pc.energy); await g.ctx.close();
  g = await open(tired(3, 1)); await g.say('I stay up'); s = await g.saved();
  ok('with the last of it gone, the late slot passes without them', s.pc.energy === 0 && s.world.scenes === 6 && s.flags.down && (await g.page.locator('#jarBtn, #closeBtn').count()) === 0, [s.pc.energy, s.world.scenes]);
  await g.say('I wake up'); ok('and somebody tells them what they missed', /tell them what they missed/.test(g.last()) && (await g.saved()).pc.energy === 3); await g.ctx.close();
  g = await open(tired(0, 2)); queue = [gm('You sit down for a second.', { state: { energy: -2 } })]; await g.say('I carry the piano'); s = await g.saved();
  ok('spent by day, they sleep through the next part of the week', s.pc.energy === 0 && s.world.scenes === 4, s.world.scenes); await g.ctx.close();

  // ---- small screens ----
  for (const [w, h] of [[320, 568], [390, 760]]) { g = await open(life(1, [maya, zoe], two, at('apron'), { world: { scenes: 40, place: 'common', spot: 'The common room' } }), { viewport: { width: w, height: h } }); await g.shot('jar-' + w); ok('the card fits at ' + w + ' pixels', !(await g.overflow()) && await g.page.evaluate(() => { document.querySelector('#jarPass').scrollIntoView({ block: 'end' }); const c = document.querySelector('#jarPass').getBoundingClientRect(), v = document.querySelector('#view-story').getBoundingClientRect(); return c.bottom <= v.bottom + 1 && c.right <= innerWidth; })); await g.ctx.close(); }
  await world.finish();
});
