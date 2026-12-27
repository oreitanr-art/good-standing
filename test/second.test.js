// The same moment from a second story model: both next to each other, one kept, and the story untouched until then.
const { start, run, gm, midgame, J } = require('./stand-in');

run(async () => {
  let by = {};
  const PLAIN = 'test-plain-text', PLAY = 'test-role-play', AUTO = 'deepseek-v4-1-flash-1017-uncensored';
  const world = await start({ reply: (last, body) => { const r = by[body.model]; return typeof r === 'function' ? r(last) : r || gm('Snow on the roof.'); }, judge: (kind, text) => (kind === 'story' && /of 15/.test(text) ? 'UNDERAGE' : null), allowed: [/422/] });
  const { ok, chats, images, likes } = world, drawn = () => images.length + likes.length;
  const settings = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.settings')));
  const tool = (g, t) => g.page.locator('#tools .tool', { hasText: t }), slips = (g) => g.page.locator('.slip');
  /* a save without the clock, the settings and the two counters that only ever go up */
  const bare = (s) => { const c = JSON.parse(J(s)); ['savedAt', 'settings', 'seq', 'hands'].forEach((k) => delete c[k]); return J(c); };
  /* the same, without what a picture adds when it arrives */
  const told = (s) => bare(Object.assign({}, s, { log: s.log.map((e) => { const c = Object.assign({}, e); ['pic', 'img', 'blur', 'shape', 'by'].forEach((k) => delete c[k]); return c; }), faces: 0, contacts: s.contacts.map((p) => Object.assign({}, p, { shown: 0, look: '' })) }));
  const paired = (g) => g.page.waitForFunction(() => document.querySelectorAll('.slip button').length === 2);
  const keep = async (g, n) => { await slips(g).nth(n).locator('button').click(); await g.page.waitForSelector('.twice', { state: 'detached' }); };
  const write = async (g, id) => { await g.page.selectOption('#rivalPick', id); await g.page.locator('.rival button', { hasText: 'Write it' }).click(); };

  // ---- from More ----
  let g = await world.open({ save: midgame({ settings: { tone: 'explicit', pics: 'all' } }) }), page = g.page;
  await g.resume(); await g.tab('more');
  ok('before a move there is nothing to compare, and it says when there is', await page.isDisabled('#rivalBtn') && /right after a move/.test(await page.textContent('#rivalNote')));
  await g.tab('story');
  by[AUTO] = gm('Maya climbs. The lamps go by.', { chronicle: 'You went up with Maya.', suggestions: ['Take a box', 'Watch the stairs', 'Say nothing'], people: [{ name: 'Maya Serrano', trust: 1, why: 'You sat still' }], picture: { shot: 'Maya on the stairs.', frame: 'wide' } });
  await g.say('I carry the heavy end'); await page.waitForSelector('figure.plate img');
  ok('one reply, and the row under it stays short', (await tool(g, 'Another take').count()) === 1 && (await tool(g, 'Another model').count()) === 0);
  const first = await g.saved(), pics = drawn(), n = chats.length;
  await g.tab('more'); await page.click('#rivalBtn');
  const list = await page.locator('#rivalPick option').allTextContents();
  ok('the choice is every other story model, with its price', list.length === 4 && !list.some((t) => /DeepSeek Flash Uncensored/.test(t)) && list.every((t) => /, \$0\.\d{4}/.test(t)) && (await page.inputValue('#rivalPick')) === PLAY, list);
  await page.selectOption('#rivalPick', PLAIN); const w1 = await page.textContent('.rival .note'); await page.selectOption('#rivalPick', 'test-passed-on'); const w2 = await page.textContent('.rival .note');
  ok('and what to know about it', /may refuse explicit scenes/.test(w1) && !/another company/.test(w1) && /another company/.test(w2) && !/may refuse/.test(w2), [w1, w2]);
  by[PLAY] = gm('The stairs creak. Maya hums a tune you know.', { chronicle: 'Maya hummed.', suggestions: ['Hum along'], state: { cash: -5 }, picture: { shot: 'Maya humming.', frame: 'wide' } });
  await write(g, PLAY); await paired(g);
  ok('the other model gets exactly what the first one got', chats.length === n + 1 && chats[n].model === PLAY && chats[n - 1].model === AUTO && J(chats[n].messages) === J(chats[n - 1].messages));
  const a = await slips(g).nth(0).textContent(), b = await slips(g).nth(1).textContent();
  ok('both stand there, each with its model, its price and what it changed', /^DeepSeek Flash Uncensored\$0\.\d{4} a reply, uncensored/.test(a) && /The lamps go by/.test(a) && /You sat still/.test(a) && /^Test Role Play\$0\./.test(b) && /hums a tune/.test(b) && !/You sat still/.test(b), [a, b]);
  await page.waitForTimeout(150);
  ok('the story is as it was, and nothing of the second is drawn', bare(await g.saved()) === bare(first) && drawn() === pics, [bare(first), bare(await g.saved()), drawn() - pics]);
  ok('one has to be kept before the next move', await page.isDisabled('#act') && (await page.getAttribute('#act', 'placeholder')) === 'Keep one of the two first' && (await page.locator('#sugg button').count()) === 0 && (await tool(g, 'Undo').count()) === 0);
  await g.shot('two-models'); ok('no sideways overflow (two models)', !(await g.overflow()));

  // ---- keep the first ----
  await keep(g, 0); await g.ready();
  ok('keeping the first changes nothing', bare(await g.saved()) === bare(first) && drawn() === pics && (await page.locator('.rival').count()) === 0);
  ok('and both can still be leafed through', /1 of 2/.test(await page.textContent('#tools')) && (await tool(g, 'Another model').count()) === 1);

  // ---- a third, kept, and used from then on ----
  by[PLAIN] = gm('Maya puts the box down and lets it slide.', { chronicle: 'The box slid.', suggestions: ['Ask why'], picture: { shot: 'Maya puts the box down.', frame: 'wide' } });
  await tool(g, 'Another model').click();
  ok('it remembers the model from last time', (await page.inputValue('#rivalPick')) === PLAY);
  await page.locator('.rival button', { hasText: 'Cancel' }).click(); ok('and can be called off', (await page.locator('.rival').count()) === 0);
  await tool(g, 'Another model').click(); await write(g, PLAIN); await paired(g); await keep(g, 1); await g.ready();
  let s = await g.saved();
  ok('keeping the second puts it in the story, consequences and all', /lets it slide/.test(J(s.log)) && !/The lamps go by/.test(J(s.log)) && s.chronicle[s.chronicle.length - 1] === 'The box slid.' && s.contacts[0].trust === 3 && J(s.suggestions) === J(['Ask why']), s.chronicle);
  await page.waitForFunction((k) => document.querySelectorAll('figure.plate img').length >= 1, 0);
  ok('and only now is it drawn', drawn() === pics + 1, drawn() - pics);
  ok('three takes at most', /3 of 3/.test(await page.textContent('#tools')) && (await tool(g, 'Another take').count()) === 0 && (await tool(g, 'Another model').count()) === 0);
  ok('the usual model hasn’t changed by itself', !(await settings(g)).textModel && /Kept the reply from Test Plain Text\./.test(await page.textContent('#tools')));
  await page.locator('.rival button', { hasText: 'Use Test Plain Text from now on' }).click();
  ok('one tap and it writes from now on', (await settings(g)).textModel === PLAIN && /Test Plain Text writes the story now/.test(await page.textContent('#tools')));
  await g.say('I ask why'); ok('and it does', chats[chats.length - 1].model === PLAIN && !/writes the story now/.test(await page.textContent('#tools')));
  await tool(g, 'Undo').click(); await g.ready();
  ok('undo goes back to the one that was kept', /lets it slide/.test(await g.story()) && (await page.locator('.twice').count()) === 0);

  // ---- when it doesn't work out ----
  await g.say('I look back'); by[AUTO] = { status: 422 }; const before = await g.saved();
  await g.tab('more'); await page.click('#rivalBtn'); await write(g, AUTO); await page.waitForSelector('#tools .warn');
  ok('a model that refuses leaves the reply standing and says so', told(await g.saved()) === told(before) && /DeepSeek Flash Uncensored didn’t get this one done, so your reply stands/.test(await page.textContent('#tools')) && (await page.locator('.twice').count()) === 0);
  let tries = 0; by[AUTO] = () => (tries++ ? gm('She looks away.') : gm('You kissed someone of 15.'));
  await g.tab('more'); await page.click('#rivalBtn'); await write(g, AUTO); await paired(g);
  ok('its reply passes the same checks: what crosses a line is thrown away and asked for again', tries === 2 && chats[chats.length - 1].model === AUTO && !/of 15/.test(await g.seen()) && /She looks away/.test(await slips(g).nth(1).textContent()));
  await page.reload(); await g.resume();
  ok('closing the page in the middle of the choice leaves the first', told(await g.saved()) === told(before) && (await page.locator('.twice').count()) === 0 && !(await page.isDisabled('#act')));
  await g.ctx.close();

  // ---- a reply that asks for dice ----
  by = { [AUTO]: gm('The chain is close.', { check: { stat: 'nerve', kind: 'plain', risk: 'standard', bonus: 0, label: 'Reach the chain' }, suggestions: [] }), [PLAY]: gm('You have the chain in your hand.') };
  g = await world.open({ save: midgame() }); page = g.page; await g.resume(); await g.send('I go for the chain'); await page.waitForSelector('#rollBtn');
  await g.tab('more'); await page.click('#rivalBtn'); await write(g, PLAY); await paired(g);
  ok('no dice are rolled for one of the two before it is kept', (await page.locator('#rollBtn').count()) === 0 && /Asks for a check: Reach the chain/.test(await slips(g).nth(0).textContent()));
  await keep(g, 0); ok('then they are there', (await page.locator('#rollBtn').count()) === 1);
  await tool(g, 'Another model').click(); await write(g, PLAY); await paired(g); await keep(g, 1); await g.ready();
  ok('or not, when the other one is kept', (await page.locator('#rollBtn').count()) === 0 && !(await page.isDisabled('#act')));
  await g.ctx.close();

  // ---- in private ----
  by = { [AUTO]: gm('Maya climbs on.') };
  g = await world.open({ save: midgame({ contacts: [{ name: 'Maya Serrano', cast: 'maya', trust: 4, pull: 4 }] }) }); page = g.page; await g.resume();
  by[AUTO] = gm('Maya climbs on.', { private: 'Maya Serrano' }); await g.say('I wait'); by[AUTO] = 'She closes the door behind you.'; await page.click('#closeBtn'); await page.waitForSelector('[data-pace]');
  by[AUTO] = 'She takes your hand.'; await g.say('I hold out my hand'); by[AUTO] = 'She takes your hand and sits down.'; await tool(g, 'Another take').click(); await g.ready();
  by[PLAY] = 'She laughs and takes both your hands.'; await tool(g, 'Another model').click(); await write(g, PLAY); await paired(g);
  ok('Cut away stays within reach during the choice', await page.isVisible('#cutBtn') && (await page.locator('[data-pace]').count()) === 0);
  await keep(g, 1); await g.ready(); await page.locator('.rival button', { hasText: 'Use Test Role Play from now on' }).click();
  ok('in a private scene it is the model for private scenes that changes', (await settings(g)).sceneModel === PLAY && !(await settings(g)).textModel && /writes private scenes now/.test(await page.textContent('#tools')));
  by[PLAY] = 'She leans back.'; await g.say('I sit down too'); ok('and it writes the next line there', chats[chats.length - 1].model === PLAY);
  await tool(g, 'Another take').click(); await g.ready(); by[AUTO] = 'She smiles at the ceiling.'; await tool(g, 'Another model').click(); await write(g, AUTO); await paired(g); by[AUTO] = gm('Later, the kettle boils.');
  await page.click('#cutBtn'); await page.waitForSelector('#carryBtn');
  ok('and still ends it in one tap', (await g.saved()).scene === null && /the kettle boils/.test(await g.story()) && (await page.locator('.twice').count()) === 0);
  await g.ctx.close();

  // ---- while it arrives ----
  g = await world.open({ save: midgame(), slow: true }); page = g.page; await g.resume(); await page.evaluate(() => { window.__fast = 1; }); by[AUTO] = gm('The first one stands here.'); await g.say('I wait');
  await page.evaluate(() => { window.__fast = 0; window.__feed = null; }); await g.tab('more'); await page.click('#rivalBtn'); await write(g, PLAY); await page.waitForFunction(() => window.__feed);
  await page.evaluate(() => window.__feed('The second one arrives. '));
  await page.waitForFunction(() => /The second one arrives/.test((document.querySelectorAll('.slip')[1] || {}).textContent || ''));
  ok('the first stays in view while the second arrives next to it', /The first one stands here/.test(await slips(g).nth(0).textContent()) && /Test Role Play is writing|The second one arrives/.test(await slips(g).nth(1).textContent()) && (await page.locator('.slip button').count()) === 0);
  await page.click('#send'); await g.ready();
  ok('Stop drops it and keeps the first', /The first one stands here/.test(await g.story()) && !/The second one arrives/.test(await g.story()) && !/second one/.test(J(await g.saved())));
  await g.ctx.close();

  // ---- pictures and the save in the meantime ----
  let free; const held = new Promise((r) => { free = r; });
  g = await world.open({ save: midgame({ settings: { tone: 'explicit', pics: 'all' }, contacts: [{ id: 'r1', name: 'Rook Vale', age: 40, pronouns: 'he', trust: 3, pull: 3, look: 'man of 40, pale skin, grey hair, thin' }] }), slow: true }); page = g.page;
  await page.route('**/image/**', async (r) => { await held; return r.fallback(); });
  await g.resume(); await page.evaluate(() => { window.__fast = 1; }); by[AUTO] = gm('Rook Vale coils a rope.', { chronicle: 'Rook coiled a rope.', picture: { who: ['Rook Vale'], shot: 'Rook Vale coils a rope.', frame: 'wide' } }); await g.say('I watch him');
  const kept = await g.saved(); await page.evaluate(() => { window.__fast = 0; window.__feed = null; }); await g.tab('more'); await page.click('#rivalBtn'); await write(g, PLAY); await page.waitForFunction(() => window.__feed);
  free(); await page.waitForFunction(() => document.querySelector('#spendNote').textContent && !/Developing/.test(document.querySelector('#view-people').textContent)); await page.waitForTimeout(400);
  s = await g.saved();
  ok('a picture that arrives in the meantime doesn’t save half a story', s.chronicle.includes('Rook coiled a rope.') && s.lastRequest === null && s.log.length === kept.log.length, [s.lastRequest, s.log.length, kept.log.length]);
  await page.evaluate(() => { window.__feed('Rook drops the rope.'); window.__end(); }); await paired(g); await keep(g, 0); await page.waitForSelector('figure.plate img');
  s = await g.saved(); ok('and the first reply still gets its own', s.log.filter((e) => e.t === 'gm' && e.img).length === 1 && s.faces.r1, [s.faces, s.log.map((e) => e.img)]);
  await g.ctx.close();

  // ---- narrow and wide ----
  by = { [AUTO]: gm('The stairs creak. ' + Array.from({ length: 18 }, (x, i) => 'Maya counts lamp number ' + (i + 1) + '. ').join('')), [PLAY]: gm('Averyveryverylongwordwithoutanyspacesatallinitwhichhastobreaksomewhere. ' + Array.from({ length: 24 }, (x, i) => 'Door ' + (i + 1) + ' goes by on the left. ').join('')) };
  for (const v of [320, 1280]) {
    g = await world.open({ save: midgame(), viewport: { width: v, height: 900 } }); page = g.page; await g.resume(); await g.say('I wait');
    await g.tab('more'); await page.click('#rivalBtn'); const o1 = await g.overflow(); await write(g, PLAY); await paired(g);
    const at = await page.evaluate(() => [...document.querySelectorAll('.slip')].map((n) => { const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
    ok(v === 320 ? 'one above the other on a phone' : 'side by side on a wide screen', !o1 && !(await g.overflow()) && (v === 320 ? at[0][0] === at[1][0] && at[0][1] < at[1][1] : at[0][1] === at[1][1] && at[0][0] < at[1][0]), at);
    if (v === 1280) await g.shot('two-models-wide');
    await keep(g, 1); const o2 = await g.overflow(); ok('and the row under the reply still fits at ' + v, !o2);
    await g.ctx.close();
  }
  await world.finish();
});
