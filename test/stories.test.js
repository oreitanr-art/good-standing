// Everyone's own story: turning points and how they end, and a life that opens with a person instead of a job.
const { start, run, gm, midgame } = require('./stand-in');

run(async () => {
  let queue = [];
  const world = await start({ reply: () => (queue.length ? queue.shift() : gm('Rain on the pier. Ines counts the change.')) });
  const { ok, chats } = world;
  const who = async (g, name) => (await g.saved()).contacts.find((p) => p.name.indexOf(name) === 0);
  const about = (g, name) => JSON.parse(g.last().split('\n').find((l) => l.indexOf('{"name":"' + name) === 0) || '{}');

  // ---- one turning point, from start to end ----
  let g = await world.open({ save: midgame() }), page = g.page;
  await g.resume();
  await g.say('I wait');
  ok('someone who trusts you comes to a turning point of their own', (await who(g, 'Ines')).arc.on === 1);
  queue = [gm('A notice is nailed to the wheelhouse. Ines folds her arms.', { people: [{ name: 'Ines Varga-Holt', trust: 0, turn: 'well', why: 'You saw the notice' }] })];
  await g.say('I look at the wheelhouse');
  ok('the game master is told what it is', /\[EVENT\] A turning point in the life of Ines Varga-Holt begins in this scene or the next\. A Halcyon notice is nailed to the ferry/.test(g.last()) && /"turn" is only for someone whose record has a "turning_point"/.test(g.rules()));
  ok('it is never over in the reply that brought it up', (await who(g, 'Ines')).arc.on === 1);
  await g.say('I ask about it');
  ok('it stays on her record until it is settled', /^The notice from Halcyon\. A Halcyon notice/.test(about(g, 'Ines').turning_point) && !/\[EVENT\] A turning point/.test(g.last()));
  await g.tab('people'); await page.click('.who .words .tool');
  ok('her card says so, without giving anything away', /Her story\s*The notice from Halcyon\s*Happening now\.\s*There’s more to come\./.test(await page.textContent('.who')) && !/nine days/.test(await page.textContent('.who')));
  await g.tab('story');
  queue = [gm('She lets you read it out. Twice.', { people: [{ name: 'Ines Varga-Holt', trust: 0, pull: 0, turn: 'well', why: 'You read the notice out to her' }] })];
  await g.say('I read it out to her');
  let p = await who(g, 'Ines');
  ok('how it went is kept', p.arc.on === 0 && p.arc.done.length === 1 && p.arc.done[0].how === 'well', p.arc);
  ok('and said in the story', /The notice from Halcyon\s*It went well for Ines\. You read the notice out to her\./.test(await page.textContent('.turned')));
  await page.locator('.turned').scrollIntoViewIfNeeded(); await g.shot('turning-point');
  await page.locator('#tools .tool', { hasText: 'Undo' }).click(); await g.ready();
  ok('undo takes it back', (await who(g, 'Ines')).arc.on === 1 && (await page.locator('.turned').count()) === 0);
  await page.fill('#act', '');

  // ---- the rest of her story ----
  const ends = ['badly', 'open', 'badly', 'badly'], seen = [], gaps = [];
  for (let n = 0; n < 40 && seen.length < 4; n++) {
    p = await who(g, 'Ines');
    if (p.arc.on && p.arc.done.length === seen.length) {
      seen.push(p.arc.since); await g.say('I stay with Ines ' + n);
      queue = [gm('Ines looks at the water. ' + n, { people: [{ name: 'Ines Varga-Holt', trust: 0, turn: ends[seen.length - 1], why: 'You were there, turn ' + seen.length }] })];
      await g.say('I help Ines ' + n); gaps.push((await who(g, 'Ines')).arc.since);
    } else await g.say('I pass the time ' + n);
  }
  p = await who(g, 'Ines');
  ok('four turning points, one after the other', p.arc.done.map((d) => d.how).join() === 'badly,open,badly,badly' && p.arc.on === 0, p.arc);
  ok('with time to breathe between them', seen.slice(1).every((s, i) => s - gaps[i] >= 4), [seen, gaps]);
  ok('what she wants next depends on how it ended', /find out who she is on dry land/.test(p.want));
  await g.say('I walk on with Ines');
  ok('and the game master knows both', /The ferry is gone\. Now she wants/.test(g.rules()) && about(g, 'Ines').their_story.length === 4 && /^The notice from Halcyon\. It went badly\. You were there, turn 1\.$/.test(about(g, 'Ines').their_story[0]) && !about(g, 'Ines').turning_point, about(g, 'Ines'));
  await g.tab('people');
  if (!(await page.locator('.who .turns').count())) await page.click('.who .words .tool');
  ok('her card tells the whole of it', (await page.locator('.who .turns li').count()) === 4 && /That was the last of it/.test(await page.textContent('.who')));
  await page.locator('.who .turns').scrollIntoViewIfNeeded(); await g.shot('their-story');
  ok('no sideways overflow (their story)', !(await g.overflow()));
  await page.reload(); await g.resume();
  ok('it survives a reload', (await who(g, 'Ines')).arc.done.length === 4 && /dry land/.test((await who(g, 'Ines')).want));
  await g.ctx.close();

  // ---- who gets one, and who doesn't ----
  const at = (since, on) => ({ on: on || 0, since, done: [] });
  g = await world.open({ save: midgame({ world: { step: 5, king: false, kingNext: false, scenes: 20, district: 'wrack', place: 'Cutler’s Rise' }, contacts: [
    { id: 'a1', name: 'Tess Arrow', age: 17, own: 1, want: 'A boat', trust: 5 }, { id: 'a2', name: 'Rook Vale', age: 40, pro: 'he', want: 'To sell rope', trust: 2 }, { id: 'a3', name: 'Lio Marsh', age: 33, pro: 'he', own: 1, want: 'To open a second pawn counter.', trust: 3 }],
    log: [{ t: 'gm', id: 2, text: 'Tess Arrow, Rook Vale and Lio Marsh wait for the ferry.' }] }) }); page = g.page;
  await g.resume();
  queue = [gm('Tess Arrow, Rook Vale and Lio Marsh wait.')]; await g.say('I wait with them');
  await g.say('I go on waiting with Lio');
  ok('someone you wrote in has a story too, built on what they want', /A turning point in the life of Lio Marsh begins in this scene or the next\. Lio makes a first real move towards what Lio wants: to open a second pawn counter\./.test(g.last()));
  ok('nobody on record as young does, and no passing stranger', !/life of (Tess|Rook)/.test(JSON.stringify(chats[chats.length - 1])));
  await g.ctx.close();

  // ---- one at a time, and nothing hangs for ever ----
  g = await world.open({ save: midgame({ world: { step: 5, king: false, kingNext: false, scenes: 30, district: 'wrack', place: 'Cutler’s Rise' }, contacts: [{ name: 'Ines Varga-Holt', cast: 'ines', trust: 3, pull: 4, arc: at(22, 1) }, { name: 'Tomas Reyk', cast: 'tomas', trust: 3, pull: 2, arc: { on: 0, since: 2, done: [{ how: 'nonsense', why: 'x' }, { how: 'well', why: 'She is 15' }] } }] }) }); page = g.page;
  await g.resume();
  p = await who(g, 'Tomas');
  await g.say('I wait for Tomas');
  p = await who(g, 'Tomas');
  ok('a file can’t carry in a made-up result, or a reason that mentions anyone young', p.arc.done.length === 1 && p.arc.done[0].why === '', p.arc);
  ok('two people never come to a head at once', p.arc.on === 0 && (await who(g, 'Ines')).arc.on === 1);
  await g.say('I wait a little longer');
  p = await who(g, 'Ines');
  ok('one the player lets lie is left open', p.arc.on === 0 && p.arc.done[0].how === 'open' && /It was left open|left it open/.test(await page.textContent('.turned')), p.arc);
  await g.say('And longer');
  ok('and then it is somebody else’s turn', (await who(g, 'Tomas')).arc.on === 1);
  await g.say('I go home');
  ok('they come to the player if they aren’t there', /A turning point in the life of Tomas Reyk brings him to the character in the next scene or two\. Tomas has written down, from memory/.test(g.last()));
  await g.ctx.close();

  // ---- a life that opens with a person ----
  const begin = async (o, meet) => {
    const m = await world.open(o); await m.page.click('#newBtn');
    await m.page.fill('#pcName', 'Dov Harrow'); if (meet) await m.page.check('#meet-' + meet, { force: true });
    await m.page.check('#hook-someone', { force: true });
    const note = await m.page.textContent('#hookWho'), shown = await m.page.isVisible('#hookWho');
    await m.page.locator('#hookWho').scrollIntoViewIfNeeded(); await m.shot('someone-first');
    const wide = await m.overflow();
    await m.page.click('#beginBtn'); await m.ready();
    return { m, note: shown ? note : '', wide };
  };
  let b = await begin({ settings: { tone: 'explicit', pics: 'off' } }, 'juno');
  ok('the form says who it opens with', /It opens with Juno Achterberg/.test(b.note) && !b.wide, b.note);
  ok('the first scene is hers, with no job in it', /Opening premise: The waiting room of Meridian’s office/.test(b.m.last()) && /let Juno speak first/.test(b.m.last()) && /There is no job yet/.test(b.m.last()) && !/Put the place and the job/.test(b.m.last()));
  ok('and the game master has all of her from the first word', /\[PEOPLE HERE\][^[]*"name":"Juno Achterberg"/.test(b.m.last()) && (await who(b.m, 'Juno')).cast === 'juno' && (await b.m.saved()).crossing === '');
  await b.m.ctx.close();
  const met = [];
  for (let i = 0; i < 4; i++) { b = await begin({ settings: { tone: 'explicit', pics: 'off' }, wants: { who: ['men'], set: true } }); met.push((await b.m.saved()).contacts[0].cast); if (!i) ok('chance says so too', /Chance decides who/.test(b.note)); await b.m.ctx.close(); }
  ok('chance keeps to the people who interest you', met.every((k) => k === 'tomas' || k === 'kestrel'), met);
  await world.finish();
});
