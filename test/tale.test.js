// The story so far: written once lines drop out of the record, read and corrected by the player, checked like everything else.
const { start, run, gm, midgame, J } = require('./stand-in');

run(async () => {
  let queue = [], word = null, tale = null, hold = null;
  const world = await start({
    reply: () => (queue.length ? queue.shift() : gm('Snow on the roof.', { chronicle: 'You waited in the hall.' })),
    judge: (kind) => (kind === 'story' ? word : null),
    tale: async (last) => { if (hold) await hold; return typeof tale === 'function' ? tale(last) : tale; }
  });
  const { ok, chats, tales, asks } = world;
  const lines = (n) => Array.from({ length: n }, (x, i) => 'Line ' + (i + 1) + ' of the record.');
  const last = () => chats[chats.length - 1].messages[chats[chats.length - 1].messages.length - 1].content;
  const between = (t, a, b) => (t.split(a)[1] || '').split(b)[0];
  const written = (g, text) => g.page.waitForFunction((t) => (JSON.parse(localStorage.getItem('goodstanding.save.v2')).tale || {}).text.includes(t), text);
  /* a move, from whichever tab is open */
  const say = async (g, t) => { await g.tab('story'); await g.say(t); };
  const undo = async (g) => { await g.tab('story'); const n = (await g.saved()).lines; await g.page.locator('#tools .tool', { hasText: 'Undo' }).click(); await g.page.waitForFunction((x) => JSON.parse(localStorage.getItem('goodstanding.save.v2')).lines < x, n); };
  const box = (g) => g.page.textContent('#taleBox'), hit = (g, name) => g.page.locator('#taleBox button', { hasText: name });

  // ---- a short story has none ----
  let g = await world.open({ save: midgame() }), page = g.page;
  await g.resume(); await say(g, 'I wait');
  await g.tab('ledger');
  ok('a new story has none, and says what it is for', /Nothing written yet\./.test(await box(g)) && /only sees the newest part of the record/.test(await box(g)) && (await hit(g, 'Write it now').count()) === 0 && tales.length === 0);
  ok('the game master gets the record alone', /\[RECORD\]/.test(last()) && !/STORY SO FAR/.test(last()));
  await g.ctx.close();

  // ---- it writes itself ----
  tale = 'You took a part in Maya’s play and gave the envelope back unopened.\n\nShe has trusted you a little more since, and the crown is still out there.';
  g = await world.open({ save: midgame({ chronicle: lines(38) }) }); page = g.page;
  await g.resume(); await say(g, 'I wait');
  ok('nothing is written while fewer than ten lines have dropped out', tales.length === 0 && /- Line 38 /.test(last()));
  ok('and none is lost: the lines without a summary stay in the record', /- Line 1 of/.test(last()) && !/STORY SO FAR/.test(last()));
  await say(g, 'I wait again'); await written(g, 'gave the envelope back');
  let s = await g.saved();
  ok('then the older lines are written up, and only those', tales.length === 1 && /- Line 10 of/.test(tales[0]) && !/- Line 11 of/.test(tales[0]) && /None yet\./.test(tales[0]) && s.tale.n === 10 && s.tale.own === 0 && s.lines === 40, [s.tale, s.lines, tales[0]]);
  ok('by the story model, told who is who', /The character is Dov Harrow\./.test(tales[0]) && asks[asks.length - 1].model === chats[0].model);
  await say(g, 'I look out');
  ok('the game master gets it, then the rest line by line', /gave the envelope back/.test(between(last(), '[STORY SO FAR]', '[RECORD]')) && /^[^\n]*\n- Line 11 of/.test(between(last(), '[RECORD]', '[WHAT')) && !/- Line 10 of/.test(last()), last().slice(-900));
  ok('and is told which of them comes first', /\[STORY SO FAR\] is only a short summary[^.]*what people remember and the record go before it/.test(chats[chats.length - 1].messages[0].content));
  await g.tab('ledger');
  ok('the player reads it on the Ledger', (await page.locator('#taleBox .told').count()) === 2 && /Correct it/.test(await box(g)) && /Bring it up to date/.test(await box(g)) && /on Venice/.test(await box(g)), await box(g));
  await g.shot('story-so-far');
  ok('no sideways overflow (story so far)', !(await g.overflow()));
  ok('the record is numbered from the start of the story', (await page.getAttribute('#jbRecord', 'start')) === '41', await page.getAttribute('#jbRecord', 'start'));

  // ---- undo ----
  await g.tab('story'); await undo(g); await undo(g);
  s = await g.saved();
  ok('undo keeps it: it only tells what undo can’t take back', s.lines === 39 && /gave the envelope back/.test(s.tale.text), [s.lines, s.tale]);

  // ---- corrected by hand ----
  await g.tab('ledger'); await hit(g, 'Correct it').click();
  await page.fill('#taleText', 'You took a part in Maya’s play and read the envelope first.');
  await hit(g, 'Save').click(); await written(g, 'read the envelope first');
  s = await g.saved();
  ok('the player can correct it', s.tale.own === 1 && s.tale.n === 10 && /Corrected by you/.test(await box(g)) && (await page.locator('#taleText').count()) === 0, s.tale);
  await say(g, 'I go on'); await undo(g);
  ok('the correction reaches the game master and outlives undo', /read the envelope first/.test(between(last(), '[STORY SO FAR]', '[RECORD]')) && /read the envelope first/.test((await g.saved()).tale.text));
  await g.tab('ledger'); await hit(g, 'Correct it').click(); await page.fill('#taleText', 'Something else.'); await hit(g, 'Cancel').click();
  ok('Cancel leaves it as it was', /read the envelope first/.test(await box(g)) && !/Something else/.test(J(await g.saved())));
  await hit(g, 'Correct it').click(); await page.fill('#taleText', 'You kissed someone of 15.'); await hit(g, 'Save').click();
  await page.waitForSelector('#taleBox .warn');
  ok('a line the game doesn’t cross is refused here too, and the text stays to be changed', /can’t keep that/.test(await box(g)) && /of 15/.test(await page.inputValue('#taleText')) && /read the envelope first/.test((await g.saved()).tale.text));
  word = 'FORCED'; await page.fill('#taleText', 'They kissed on the stairs.'); await hit(g, 'Save').click();
  await page.waitForFunction(() => /can’t keep that/.test(document.querySelector('#taleBox').textContent));
  ok('so is what the check turns down', !/on the stairs/.test(J(await g.saved()))); word = null;
  await page.fill('#taleText', ''); await hit(g, 'Save').click(); await page.waitForFunction(() => /Nothing written yet/.test(document.querySelector('#taleBox').textContent));
  s = await g.saved();
  ok('emptied, it can be written again from the record', s.tale.text === '' && s.tale.n === 0 && (await hit(g, 'Write it now').count()) === 1, s.tale);

  // ---- asked for ----
  tale = '**Summary:** You kept the stairs.'; await hit(g, 'Write it now').click(); await page.waitForFunction(() => /came back empty/.test(document.querySelector('#taleBox').textContent));
  ok('an answer too short to be one is not kept', (await g.saved()).tale.text === '');
  tale = 'Summary so far: You kept the stairs all night and nobody came for the crown. **Maya** still owes you an answer.\n[[STATE]]\n{"state":{}}';
  await hit(g, 'Write it now').click(); await written(g, 'You kept the stairs all night');
  s = await g.saved();
  ok('asked for, it covers everything up to now, tidied', s.tale.n === s.lines && s.tale.text === 'You kept the stairs all night and nobody came for the crown. Maya still owes you an answer.' && /- Line 38 of/.test(tales[tales.length - 1]), s.tale);
  ok('and there is nothing left to bring up to date', (await hit(g, 'Bring it up to date').count()) === 0);
  await say(g, 'I go on'); await undo(g); await undo(g);
  ok('undo past what it tells brings back the one before', !/kept the stairs all night/.test((await g.saved()).tale.text));
  await g.ctx.close();

  // ---- what the model writes is checked ----
  g = await world.open({ save: midgame({ chronicle: lines(40) }) }); page = g.page; await g.resume();
  tale = 'You waited for the cable car in the snow and then you kissed someone of 15.'; let n = tales.length;
  await say(g, 'I wait'); await page.waitForTimeout(300);
  s = await g.saved();
  ok('a summary that crosses a line is never kept', tales.length === n + 1 && s.tale.text === '' && !/of 15/.test(J(s)), s.tale);
  await say(g, 'I wait'); await page.waitForTimeout(150);
  ok('and it waits a little before trying again', tales.length === n + 1);
  tale = 'You waited on the stairs for a long time, and the crown stayed where it was.'; await say(g, 'I wait'); await say(g, 'I wait'); await written(g, 'for a long time');
  ok('then it does', tales.length === n + 2);
  await g.ctx.close();

  // ---- while it is being written ----
  let free; hold = new Promise((r) => { free = r; });
  g = await world.open({ save: midgame({ chronicle: lines(40) }) }); page = g.page; await g.resume(); n = tales.length;
  tale = 'You waited, and the summary of it came late but it came all the same.';
  await say(g, 'I wait'); await page.waitForTimeout(100);
  await say(g, 'I go on'); await g.tab('ledger');
  ok('the story goes on while it is written, and the button says so', tales.length === n + 1 && (await hit(g, 'Writing').isDisabled()));
  await g.tab('more'); await page.click('#anotherBtn'); await page.fill('#pcName', 'Vesna Okoro'); await page.click('#beginBtn'); await g.ready();
  free(); hold = null; await page.waitForTimeout(250);
  s = await g.saved();
  ok('a summary never lands in another life', s.pc.name === 'Vesna Okoro' && s.tale.text === '' && s.lines === 1, [s.tale, s.lines]);
  await g.ctx.close();

  // ---- a save from before, and an odd one ----
  g = await world.open({ save: midgame({ chronicle: lines(60), tale: { text: 'You kissed someone of 15.', n: 999, own: 'x' }, lines: 'many' }) }); page = g.page; await g.resume();
  tale = null; await g.tab('ledger');
  ok('a file can’t bring in what the game wouldn’t keep', /Nothing written yet/.test(await box(g)));
  tale = 'You have been on these stairs for sixty lines now and the record says so.'; await say(g, 'I wait'); await written(g, 'sixty lines'); s = await g.saved();
  ok('and an old save starts counting from its record', s.lines === 61 && s.chronicle.length === 60 && s.tale.n === 31, [s.lines, s.tale.n]);
  await g.ctx.close();

  for (const w of [320, 1280]) {
    g = await world.open({ save: midgame({ chronicle: lines(20), lines: 20, tale: { text: 'Averyveryverylongwordwithoutanyspacesatallinitwhichhastobreaksomewhere. ' + 'You went on and on and on. '.repeat(12), n: 8, own: 1 } }), viewport: { width: w, height: 800 } });
    await g.resume(); await g.tab('ledger'); const a = await g.overflow(); await hit(g, 'Correct it').click(); const b = await g.overflow();
    ok('no sideways overflow at ' + w, !a && !b, [a, b]);
    if (w === 1280) await g.shot('story-so-far-wide');
    await g.ctx.close();
  }
  await world.finish();
});
