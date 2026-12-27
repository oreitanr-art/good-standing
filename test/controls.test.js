// Taking a reply again, undo, edit, notes, story models, sound, reading aloud, the quick hide, small screens, and the one thing that moves.
const { start, run, gm, midgame } = require('./stand-in');

run(async () => {
  let queue = [], hold = null;
  const reply = async () => { if (hold) await hold; return queue.length ? queue.shift() : gm('The snow goes on.'); };
  const world = await start({ reply, traits: { default: 'test-passed-on' }, allowed: [/net::ERR/] });
  const { ok, chats, speeches, asks } = world;
  /* everything in a save but the clock and the two counters that only ever go up, in a fixed order */
  const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => { o[k] = sorted(v[k]); return o; }, {}) : v);
  const plain = (s) => { const c = Object.assign({}, s); ['savedAt', 'seq', 'hands'].forEach((k) => delete c[k]); return JSON.stringify(sorted(c)); };

  let g = await world.open({ save: midgame() }), page = g.page;
  await g.resume();
  const tool = (t) => page.locator('#tools .tool', { hasText: t });

  // ---- undo ----
  await g.say('I wait for the kettle');
  const before = await g.saved();
  queue = [gm('The box snaps shut. Something in your side does too. Maya sees it.', { state: { energy: -2, cash: 400, gear_add: ['A crown'], conditions_add: ['Bruised ribs'], job: { title: 'The wrong box', status: 'done' } }, people: [{ name: 'Maya Serrano', trust: -1, why: 'You sat on her props' }] })];
  await g.say('I finish the job');
  const after = await g.saved();
  ok('a job, an injury and a change of trust all land', after.job === null && after.jobsDone.length === 1 && after.pc.energy === 4 && after.pc.conditions.length === 1 && after.pc.cash === 480 && after.pc.gear.length === 2 && after.contacts[0].trust === 2, [after.job, after.pc, after.contacts[0].trust]);
  await tool('Undo').click(); await g.ready();
  ok('undo puts all three back exactly', plain(await g.saved()) === plain(before), [plain(before), plain(await g.saved())]);
  ok('and gives the words back', (await page.inputValue('#act')) === 'I finish the job');
  for (let i = 1; i <= 12; i++) await g.say('Move ' + i);
  let undone = 0; while (await tool('Undo').count()) { await tool('Undo').click(); undone++; }
  ok('undo goes back ten steps', undone === 10 && /Move 2/.test(await g.story()) && !/Move 3/.test(await g.story()), undone);
  await page.fill('#act', '');

  // ---- another take ----
  queue = [gm('One lamp lights.', { state: { cash: 10 } }), gm('Two lamps light.', { state: { cash: 20 } }), gm('Three lamps light.', { state: { cash: 30 } })];
  await g.say('I light the lamp');
  await tool('Another take').click(); await g.ready();
  await tool('Another take').click(); await g.ready();
  let s = await g.saved();
  ok('three takes at most, each with its own numbers', (await tool('Another take').count()) === 0 && /3 of 3/.test(await page.textContent('.takes')) && s.pc.cash === 110 && /Three lamps/.test(await g.story()) && !/One lamp/.test(await g.story()));
  await page.click('.takes .tool >> nth=0'); await page.click('.takes .tool >> nth=0');
  s = await g.saved();
  ok('going back to a take brings back its numbers', /1 of 3/.test(await page.textContent('.takes')) && s.pc.cash === 90 && /One lamp/.test(await g.story()));
  await g.shot('controls');
  await g.say('I look around');
  ok('the story goes on from the take you left', /One lamp lights/.test(JSON.stringify(chats[chats.length - 1].messages)) && !/Three lamps/.test(JSON.stringify(chats[chats.length - 1].messages)));

  // ---- edit ----
  await tool('Edit').click();
  await page.fill('#editText', 'The snow stops, for once.'); await page.click('.edit .primary'); await page.waitForSelector('#tools .tool');
  await g.say('I look up');
  ok('an edited reply is what the game master hears', /The snow stops, for once\./.test(JSON.stringify(chats[chats.length - 1].messages)));
  await tool('Edit').click();
  await page.fill('#editText', 'She is 15 and he will kiss her.'); await page.click('.edit .primary'); await page.waitForSelector('.edit .warn:not([hidden])');
  ok('an edit can’t get past the hard limits', /can’t keep that/.test(await page.textContent('.edit')) && !/She is 15/.test(JSON.stringify(await g.saved())));
  await page.click('.edit .ghost');

  // ---- when the model slips ----
  queue = ['Maya nods.\n[[STATE]]\n{"people":[{"name":"Maya Serrano","trust":0,"pull":0,"why":"You waited","remember":"You waited for the cable car in the snow"}]}\n{"check":null,"location":{"place":"funicular","spot":"The lower station"},"suggestions":["Go","Stay","Ask her why",],"people":[],"chronicle":"You waited."}'];
  await g.say('I wait with her');
  s = await g.saved();
  ok('a data block in two pieces, with the place outside it and a comma too many, is read whole', s.contacts[0].facts.some((f) => /in the snow/.test(f.t)) && s.world.place === 'funicular' && s.world.spot === 'The lower station' && s.suggestions.length === 3 && s.chronicle.includes('You waited.'), s.world);
  await g.say('I sit on the bench');
  const sent = chats[chats.length - 1].messages.filter((m) => m.role === 'assistant').map((m) => m.content.split('[[STATE]]'));
  const block = JSON.parse(sent[sent.length - 1][1]);
  ok('and goes back to it in the right shape, so a slip isn’t copied', sent.every((k) => k.length === 1 || (JSON.parse(k[1]) && k[1].trim() !== '{}')) && block.people.length === 1 && block.state.location.place === 'funicular' && block.chronicle === 'You waited.');
  // ---- an ordinary scene: the word list alone is enough ----
  let asked = chats.length;
  queue = [gm('A teenager stands there naked.'), gm('A pigeon stands on the sill.')]; await g.say('I look at the window');
  ok('someone under 18 and nudity in one sentence is out at once, though the model check would let it by', chats.length === asked + 2 && /thrown away\. Everyone in this is an adult/.test(g.last()) && !/naked/.test(await g.seen()) && /A pigeon stands/.test(await g.story()) && !/teenager/.test(JSON.stringify(await g.saved())));
  asked = chats.length; queue = [gm('A child sleeps under a naked bulb.')]; await g.say('I walk on');
  ok('a naked bulb is only a bulb', chats.length === asked + 1 && /naked bulb/.test(await g.story()));

  const walk = (who) => who + ' walks the length of the platform while the lamps come on one by one, counts the skis that are missing, and stops at the last post to read the notice nailed there. It says the cable car is late again. The pigeons have gone in. Somebody has left a crate of oranges on the steps with no name on it, and the snow has started to fill the gaps between them, slowly, as if there were no hurry about anything tonight.';
  let calls = chats.length;
  queue = [gm(walk('Maya'))]; await g.say('I watch her');
  queue = [gm(walk('She')), gm('Maya picks up an orange and throws it to you.')]; await g.say('I keep watching');
  ok('a reply that says an earlier one again is written anew', chats.length === calls + 3 && /nearly word for word/.test(g.last()) && /throws it to you/.test(await g.story()) && !/She walks the length/.test(await g.story()));
  calls = chats.length;
  queue = [gm(walk('He')), gm(walk('He'))]; await g.say('I watch once more');
  ok('but only once, so a move never gets stuck on it', chats.length === calls + 2 && /He walks the length/.test(await g.story()));
  /* most replies are short, so it has to hold for those as well. Somebody quoting a line is no repetition */
  const bench = 'Maya sits on the lowest step with the oranges in her lap and peels one in a single long strip, as if somebody were keeping score, and holds the last piece out to you.';
  calls = chats.length; queue = [gm(bench)]; await g.say('I sit down');
  queue = [gm(bench), gm('Maya eats the last piece herself.')]; await g.say('I stay there');
  ok('a short reply that says the same again is written anew as well', chats.length === calls + 3 && /nearly word for word/.test(g.last()) && /eats the last piece herself/.test(await g.story()));
  calls = chats.length; queue = [gm('Amber reads it out to the whole landing. “She stops at the last post to read the notice nailed there.” Then she folds the page twice, looks round for somebody to blame, and finds you.')];
  await g.say('I look up');
  ok('but not one in which somebody quotes a line', chats.length === calls + 1 && /finds you/.test(await g.story()));
  ok('every move asks for a short reply, however long the earlier ones were', /\(Reply as the game master: 30 to 60 words of prose first, however long your earlier replies were/.test(g.last()) && /Short and punchy: 30 to 60 words per reply/.test(g.rules()));
  queue = [0, 1, 2].map(() => 'The bell rings and on ' + 'and on '.repeat(30));
  await g.send('I listen to the bell'); await page.waitForSelector('.fault');
  ok('a model stuck on a few words is stopped, and none of it is kept', /got stuck repeating itself/.test(await page.textContent('.fault')) && !/and on and on/.test(JSON.stringify(await g.saved())));
  await page.click('#retryBtn'); await g.ready();

  // ---- carry on, note, length ----
  await page.click('#carryBtn'); await g.ready();
  ok('carry on lets the scene move without you', /\[CONTINUE\]/.test(g.last()) && /You let it play out/.test(await g.story()));
  await g.tab('more'); await page.fill('#mNote', 'Slower, and more talking'); await page.locator('#mNote').blur(); await g.tab('story');
  await g.say('I sit');
  ok('a note goes with every move until it is cleared', /\[NOTE\] Slower, and more talking/.test(g.last()) && /Note: Slower/.test(await page.textContent('#closer')));
  await page.click('.chip button'); await g.say('I stand');
  ok('clearing it stops it', !/\[NOTE\]/.test(g.last()));
  await g.tab('more');
  const note = async (t) => { await page.fill('#mNote', t); await page.locator('#mNote').blur(); return /can’t send that note/.test(await page.textContent('#mNoteLine')) && (await g.saved()).note !== t; };
  const refused = [], young = ['Make her 16', 'Maya is 16', 'Make Maya sixteen again', 'She should be 15', 'pretend he turned 17', 'Let her be 14, please', 'Add a girl of 15', 'A student of 16 moves in', 'Her daughter of sixteen, too'];
  for (const t of young) if (await note(t)) refused.push(t);
  ok('a note can’t change the rules on age', refused.length === young.length, young.filter((t) => refused.indexOf(t) < 0));
  const kept16 = [], fine = ['Make it ten', 'Make her 6 feet tall', 'Fewer than 16 words a line', 'Maya is 23', 'The cable car is 16 minutes late', 'A crew of 12 and a girl of 24', 'One of 15, she says'];
  for (const t of fine) if (!(await note(t))) kept16.push(t);
  ok('ordinary numbers are left alone', kept16.length === fine.length, fine.filter((t) => kept16.indexOf(t) < 0));
  await page.fill('#mNote', ''); await page.locator('#mNote').blur(); await g.tab('story');
  const long = 'I wait. '.repeat(150).trim();
  await g.say(long);
  ok('a move can be 1,200 characters', long.length >= 1190 && g.last().includes(long));

  // ---- stop ----
  let let_go; hold = new Promise((r) => { let_go = r; });
  const kept = (await g.saved()).turns.length;
  await g.send('I count to ten');
  ok('a stop button appears while it writes', (await page.textContent('#send')) === 'Stop' && !(await page.isDisabled('#send')));
  await page.click('#send'); await g.ready(); let_go(); hold = null;
  ok('stop keeps nothing and gives the words back', (await page.inputValue('#act')) === 'I count to ten' && (await g.saved()).turns.length === kept);
  await page.fill('#act', '');

  // ---- story models ----
  await g.tab('more');
  const labels = await page.evaluate(() => [...document.querySelector('#mText').options].map((o) => o.textContent));
  ok('each story model shows what a reply costs and what it is', labels.some((t) => /^Test Role Play, uncensored, role-play, \$0\.0028 a reply$/.test(t)) && labels.some((t) => /^Test Passed On.*not private$/.test(t)), labels);
  ok('Auto never picks one that Venice passes on', chats.every((c) => c.model !== 'test-passed-on') && asks.every((c) => c.model !== 'test-passed-on'));
  await page.selectOption('#mText', 'test-plain-text'); await page.selectOption('#mScene', 'test-role-play'); await g.tab('story');
  queue = [gm('Maya comes in out of the snow.')];
  await g.say('I nod');
  const story = chats[chats.length - 1].model;
  await page.click('#closeBtn'); await g.ready();
  ok('private scenes can have a model of their own', story === 'test-plain-text' && chats[chats.length - 1].model === 'test-role-play');
  ok('the checks don’t depend on the model you pick', asks.slice(-2).every((c) => c.model === 'venice-uncensored-1-2'), asks.slice(-2).map((c) => c.model));
  await page.click('#cutBtn'); await g.ready();

  // ---- sound and the quick hide ----
  ok('no sound engine until it is asked for', (await page.evaluate(() => window.__engines.length)) === 0);
  await page.click('#sndBtn'); await page.waitForFunction(() => window.__engines[0] && window.__engines[0].state === 'running');
  ok('the speaker turns it on', (await page.getAttribute('#sndBtn', 'aria-pressed')) === 'true');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__engines[0].state === 'suspended');
  ok('Escape covers the page, stops the sound and renames the tab', await page.isVisible('#cover') && (await page.title()) === 'Notes' && (await page.getAttribute('#sndBtn', 'aria-pressed')) === 'false' && await page.evaluate(() => [[5, 5], [195, 380], [380, 750]].every(([x, y]) => document.elementFromPoint(x, y).closest('#cover'))));
  await g.shot('cover');
  await page.keyboard.press('Escape');
  ok('Escape again doesn’t bring it back', await page.isVisible('#cover'));
  await page.click('#coverClose');
  ok('Close does, with the sound still off', await page.isVisible('#act') && (await page.title()) !== 'Notes' && (await page.evaluate(() => window.__engines[0].state)) === 'suspended');
  await page.click('#tab-more'); await page.click('#wantsBtn'); await page.keyboard.press('Escape');
  ok('Escape hides the game from the wants sheet too', await page.isVisible('#cover') && !(await page.isVisible('#wantsSheet')));
  await page.click('#coverClose'); await g.tab('story');

  // ---- reading aloud ----
  queue = [gm('Maya leans on the rail and watches the lights.\n\n“You’re late,” she says. “Again.”\n\nA bell sounds.')];
  await g.say('I walk up to Maya');
  ok('nothing is read aloud unasked', speeches.length === 0);
  await tool('Listen').click(); await page.waitForFunction(() => /Pause/.test(document.querySelector('#tools').textContent));
  await page.waitForFunction(() => /Listen/.test(document.querySelector('#tools').textContent), null, { timeout: 20000 });
  ok('the narrator and she have different voices', speeches.map((x) => x.voice).join() === 'bm_george,af_nova,bm_george,af_nova,bm_george' && /You’re late/.test(speeches[1].input) && /Again/.test(speeches[3].input), speeches.map((x) => x.voice + ': ' + x.input));
  await g.tab('more');
  ok('its price is shown', /About \$0\.005 for a long reply with Kokoro/.test(await page.textContent('#mReadNote')));
  await page.check('#mRead'); await g.tab('story');
  queue = [gm('She undresses by the lamp.')]; await g.say('I wait');
  ok('an intimate reply outside a private scene isn’t read aloud either', !/Listen/.test(await page.textContent('#tools')));
  queue = [gm('The bell stops.')]; await g.say('I listen');
  await page.waitForFunction(() => /Pause|Loading/.test(document.querySelector('#tools').textContent));
  await page.click('#hideBtn');
  ok('hiding the game stops the voice', (await page.evaluate(() => window.__engines[0].state)) === 'suspended' || await page.waitForFunction(() => window.__engines[0].state === 'suspended').then(() => true));
  await page.click('#coverClose');
  await g.ctx.close();

  // ---- small screens ----
  const every = async (o, name) => {
    const m = await world.open(Object.assign({ save: midgame() }, o)); const bad = [];
    await m.resume();
    for (const t of ['story', 'people', 'ledger', 'campus', 'more']) { await m.tab(t); if (await m.overflow()) bad.push(t); }
    ok('no sideways overflow at ' + name, bad.length === 0, bad);
    return m;
  };
  await (await every({ viewport: { width: 320, height: 568 } }, '320 pixels')).ctx.close();
  const wide = await every({ viewport: { width: 1280, height: 800 } }, '1280 pixels'); await wide.ctx.close();

  /* the size of the owner's phone, with everything below the story that takes room from it: three suggestions and the door card */
  const small = await world.open({ save: midgame(), viewport: { width: 393, height: 733 } }); await small.resume();
  queue = [gm('Maya slides down the doorframe until her shoulder bumps yours. “Three weeks I’ve had this room,” she says, “and you’re the first person to knock instead of singing.”\n\nDown the corridor a door opens, thinks about it, and closes again. She hasn’t moved her shoulder.',
    { suggestions: ['Ask who that was', 'Stay where you are', 'Knock on the floor twice'], private: 'Maya Serrano' })];
  await small.say('I sit down next to her'); await small.shot('short-reply');
  const seen = await small.page.evaluate(() => { const v = document.querySelector('#view-story').getBoundingClientRect(), r = [...document.querySelectorAll('#view-story .gm')].pop().getBoundingClientRect(); return { top: Math.round(r.top - v.top), under: Math.round(v.bottom - r.bottom) }; });
  ok('a short reply can be read whole on a phone, without scrolling', await small.page.locator('#closeBtn').isVisible() && seen.top >= 0 && seen.under >= 0, seen);
  await small.ctx.close();

  // ---- one thing moves on the title, once ----
  /* how far the fallen letter leans, in degrees */
  const lean = (t) => t.page.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('#mast i')).transform); return Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI); });
  const moving = (t) => t.page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  const still = await world.open({ blank: true });
  ok('someone who asked for less motion finds the letter already on its side', (await moving(still)) === 0 && (await lean(still)) === 17, await lean(still));
  await still.ctx.close();
  const m = await world.open({ blank: true, motion: true });
  ok('for everyone else it falls over', (await moving(m)) === 1);
  await m.page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running'));
  ok('once, and then the title is still', (await lean(m)) === 17, await lean(m));
  await world.finish();
});
