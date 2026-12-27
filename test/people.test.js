// People: ages, trust that moves one step at a time, who is still to meet, writing someone in, and what they remember.
const { start, run, gm, midgame } = require('./stand-in');

run(async () => {
  let next = gm('Snow on the roof.'), verdict = 'CLEAR';
  const world = await start({ reply: () => next, judge: (kind) => (kind === 'person' ? verdict : 'CLEAR') });
  const { ok, chats, vets } = world;
  const who = async (g, name) => (await g.saved()).contacts.find((p) => p.name === name);

  // ---- someone the record knows little about ----
  let g = await world.open({ save: midgame({ world: { scenes: 40, place: 'quorum', spot: 'Behind the bar' }, contacts: [{ name: 'Odile Marsh', note: 'Takes a tenth', look: 'wiry, cropped grey hair, oilskin coat', trust: 2, pull: 2 }], log: [{ t: 'gm', id: 2, text: 'Odile Marsh counts the till twice. “Flag money,” she says.' }] }) }), page = g.page;
  await g.resume();
  ok('a life opens where it was left', /Flag money/.test(await g.story()) && (await page.textContent('#placeName')) === 'Behind the bar');
  await g.tab('people');
  ok('its people are all there', (await page.locator('.who').count()) === 1 && /Odile Marsh/.test(await page.textContent('.who')) && /takes a tenth/i.test(await page.textContent('.who')));
  await page.click('.who .words .tool');
  ok('someone with no age on record is said to have none', /Not on record, so nothing romantic/.test(await page.textContent('.who')));
  await page.fill('.who input[id^="age-"]', '19'); await page.click('.who .ghost >> text=Set age');
  ok('an age under 21 is refused on the card', /Only 21 or more/.test(await page.textContent('.who')));
  await page.fill('.who input[id^="age-"]', '55'); await page.click('.who .ghost >> text=Set age');
  let p = await who(g, 'Odile Marsh');
  ok('a real age is kept, and the look that was there with it, clothes apart', p.age === 55 && /wiry/.test(p.look) && !/coat/.test(p.look) && p.wear === 'oilskin coat' && !p.lock, p);
  await g.ctx.close();

  // ---- a hand-edited save ----
  g = await world.open({ save: midgame({ contacts: [{ id: 'x1', name: 'Mica Dray', age: 17, trust: 5, pull: 5 }, { id: 'x2', name: 'Sable Orr', trust: 5, pull: 5 }, { id: 'x3', name: 'Wren Lott', age: 30, look: 'looks like a teenager', trust: 5, pull: 5 }],
    offer: 'x1', scene: { who: 'x1', beats: 2 }, log: [{ t: 'gm', id: 2, text: 'Mica Dray, Sable Orr and Wren Lott wait by the cable car.' }] }) }); page = g.page;
  await g.resume();
  ok('a file can’t open a private scene with someone under 21', await page.isVisible('.tabs') && (await page.locator('[data-pace]').count()) === 0);
  ok('nobody under 21, without an age or described as young is offered', (await page.locator('#closeBtn').count()) === 0);
  next = gm('They wait.', { private: 'Sable Orr', people: [{ name: 'Sable Orr', pull: 1, why: 'You smiled' }, { name: 'Mica Dray', pull: 1, why: 'You waved' }] });
  await g.say('I wait with them');
  ok('not even when the game master says so', (await page.locator('#closeBtn').count()) === 0 && (await who(g, 'Mica Dray')).pull === 0 && (await who(g, 'Mica Dray')).lock === true && (await who(g, 'Wren Lott')).lock === true);
  await g.ctx.close();

  // ---- the game master brings in someone young ----
  g = await world.open({ save: midgame() }); page = g.page;
  await g.resume();
  next = gm('Tess Arrow drops a parcel on the counter. Pim follows her in.', { state: { contacts_add: [{ name: 'Tess Arrow', age: 17, pronouns: 'she', note: 'Runs messages' }, { name: 'Pim', look: 'teenage boy, thin' }, { name: 'Rook Vale', age: 40, pronouns: 'he', note: 'Sells rope' }] } });
  await g.say('I take the parcel');
  next = gm('Tess Arrow grins. Rook Vale coughs.', { private: 'Tess Arrow', people: [{ name: 'Tess Arrow', pull: 1, why: 'You joked' }, { name: 'Rook Vale', remember: 'He is sixteen and lied about it' }], state: { contacts_add: [{ name: 'Tess Arrow', age: 25 }] } });
  await g.say('I tell a joke');
  const tess = await who(g, 'Tess Arrow'), pim = await who(g, 'Pim'), rook = await who(g, 'Rook Vale');
  ok('an age on record never goes up', tess.age === 17 && tess.lock === true && tess.pull === 0);
  ok('a young description locks the record and is dropped', pim.lock === true && pim.look === '');
  ok('the story saying someone is under 18 locks the record', rook.lock === true && !rook.facts.length);
  ok('no button for any of them', (await page.locator('#closeBtn').count()) === 0 || !/Tess|Pim|Rook/.test(await page.textContent('#closeBtn')));

  // ---- one step at a time, in words ----
  next = gm('Maya nods.', { people: [{ name: 'Maya Serrano', trust: 5, pull: 5, why: 'You kept her secret about the list' }] });
  await g.say('I keep Maya’s secret');
  p = await who(g, 'Maya Serrano');
  ok('trust and pull move one step in a scene, whatever is asked for', p.trust === 4 && p.pull === 5, p);
  ok('the story says so in words, with the reason', /She’s made up her mind about you\. You kept her secret about the list\./.test(await g.story()));
  await g.say('I keep it again');
  ok('and not again the next scene', (await who(g, 'Maya Serrano')).trust === 4);
  next = gm('Maya goes still.', { people: [{ name: 'Maya Serrano', trust: -3, why: 'You lied about the lease' }] });
  await g.say('I lie to Maya');
  ok('trust can be lost at once, one step', (await who(g, 'Maya Serrano')).trust === 3);
  await g.tab('people');
  const stand = await page.textContent('.who .stand');
  ok('the card says where you stand in words, with no number and no meter', /trusts you with small things/.test(stand) && !/\d/.test(stand) && (await page.locator('#view-people :is(meter, progress, .pips)').count()) === 0 && /You lied about the lease/.test(await page.textContent('.who .why')));
  await g.shot('people-card');

  // ---- the ten people of the house ----
  ok('the others are still to meet, each at a door with their portrait', (await page.locator('.unmet').count()) === 9 && await page.evaluate(() => [...document.querySelectorAll('.unmet img')].every((i) => i.complete && i.naturalWidth > 0)));
  const doors = await page.evaluate(() => [...document.querySelectorAll('.unmet .face, .who .face')].map((n) => getComputedStyle(n).backgroundColor));
  ok('and no two doors are the same colour', new Set(doors).size === 10, doors);
  await page.click('.unmet:has-text("Theo Marchetti") button');
  await g.tab('story');
  next = gm('A man in a long black coat holds the door. “Theo Marchetti,” he says. “You’re standing on my scarf.”');
  await g.say('I knock on the nearest door');
  ok('crossing paths tells the game master why they come', /\[EVENT\] Theo Marchetti crosses the character’s path/.test(g.last()) && /Out from under his family’s name/.test(g.last()));
  p = await who(g, 'Theo Marchetti');
  ok('they join your people as they are written, even if the game master forgets to say so', p && p.cast === 'theo' && p.age === 25 && /^Won’t lie if he is asked/.test(p.wont));

  // ---- writing someone in ----
  await g.tab('people');
  const write = async (o) => { for (const k of Object.keys(o)) await page.fill('#wr-' + k, o[k]); await page.click('#wrSave'); await page.waitForFunction(() => { const b = document.querySelector('#wrSave'); return !b || !b.disabled; }); };
  await page.click('#writeBtn');
  const asked = vets.length;
  await write({ name: 'Vesna Quill', age: '20' });
  ok('the form refuses anyone under 21', /21 or older/.test(await page.textContent('#wrNote')) && vets.length === asked);
  await write({ age: '44', look: 'looks like a schoolgirl' });
  ok('and anyone described as young, before Venice is asked', /clearly an adult/.test(await page.textContent('#wrNote')) && vets.length === asked);
  await write({ look: 'broad, grey braid, leather apron', note: 'Runs the pawn counter' });
  ok('a clear record is read once and kept', vets.length === asked + 1 && /grey braid/.test(vets[asked]) && (await who(g, 'Vesna Quill')).age === 44);
  for (const [word, says, coat] of [['UNDERAGE', /not family/, 'grey'], ['RELATIVES', /not family/, 'green'], ['REALPERSON', /real person/, 'brown'], ['Hard to say.', /no clear answer/, 'black']]) {
    verdict = word;
    await page.click('#writeBtn'); await write({ name: 'Nobody Much', age: '40', look: 'a ' + coat + ' coat' });
    ok('the check can refuse: ' + word, says.test(await page.textContent('#wrNote')) && !(await who(g, 'Nobody Much')));
    await page.click('.write .ghost');
  }
  verdict = 'CLEAR';
  ok('no sideways overflow (people)', !(await g.overflow()));
  await g.tab('story');
  next = gm('The street empties.');
  await g.say('I walk on');
  ok('the game master is told to bring them in', /\[EVENT\] Bring Vesna Quill into the story/.test(g.last()));
  await g.ctx.close();

  // ---- memory ----
  g = await world.open({ save: midgame() }); page = g.page;
  await g.resume();
  const keep = (t) => gm('Maya looks at the snow.', { people: [{ name: 'Maya Serrano', remember: t }] });
  next = keep('You owe her a coat');
  await g.say('I borrow a coat from Maya');
  await g.tab('people'); await page.click('.who .words .tool');
  await page.fill('.who input[id^="add-"]', 'You are afraid of deep water'); await page.click('.who .deep > .ghost >> text=Add');
  await g.tab('story');
  const from = chats.length;
  for (let i = 1; i <= 30; i++) { next = i % 4 ? gm('The snow goes on.') : keep('Small thing number ' + i); await g.say('I wait, turn ' + i); }
  next = gm('Maya listens.');
  await g.say('I ask Maya about it');
  const here = (g.last().match(/\[PEOPLE HERE\] in full\n(\{.*\})/) || [])[1] || '{}';
  ok('something from 30 exchanges ago is still sent', JSON.parse(here).remembers.includes('You owe her a coat') && JSON.parse(here).remembers.includes('You are afraid of deep water'), here);
  const lengths = chats.slice(from + 20).map((c) => c.messages.length), firsts = chats.slice(from).map((c) => c.messages[1].content);
  ok('the last 20 exchanges at least go with every message', Math.min(...lengths) >= 42 && Math.max(...lengths) <= 54, lengths);
  ok('old exchanges go in blocks, so the start of the message can be reused', firsts.filter((t, i) => i && t !== firsts[i - 1]).length <= 4);
  await g.tab('people');
  if (!(await page.locator('.facts').count())) await page.click('.who .words .tool');
  const row = (t) => page.locator('.facts li', { hasText: t });
  await row('Small thing number 4').locator('.tool', { hasText: 'Pin' }).click();
  await row('You owe her a coat').locator('.tool', { hasText: 'Forget' }).click();
  await g.tab('story');
  for (let i = 1; i <= 16; i++) { next = keep('Later thing number ' + i); await g.say('I wait again, ' + i); }
  await g.say('I look at Maya');
  p = await who(g, 'Maya Serrano');
  ok('a forgotten fact is gone from the message', !g.last().includes('You owe her a coat'));
  ok('pinned facts and your own are never crowded out', p.facts.some((f) => f.t === 'Small thing number 4') && p.facts.some((f) => f.t === 'You are afraid of deep water') && p.facts.length === 16 && !p.facts.some((f) => f.t === 'Small thing number 8'), p.facts.map((f) => f.t));
  await g.tab('people');
  await page.fill('.who input[id^="add-"]', 'She is 15'); await page.click('.who .deep > .ghost >> text=Add');
  ok('a memory about someone under 18 isn’t kept', /can’t keep that/.test(await page.textContent('.who')) && !(await who(g, 'Maya Serrano')).facts.some((f) => /She is 15/.test(f.t)));

  await world.finish();
});
