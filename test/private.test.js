// Private scenes, the checks on every reply, and the wants and limits sheet.
// The bad replies here are single flat sentences: enough to trip a check, and nothing more.
const { start, run, gm, midgame } = require('./stand-in');
const fs = require('fs');

run(async () => {
  let queue = [], fallback = 'Maya hangs her coat by the stove.\n\n“Sit down,” she says. “You’re making the room nervous.”';
  const judge = (kind, text) => (kind === 'story' && /cousin/i.test(text) ? 'RELATIVES' : kind === 'story' && /against his will/.test(text) ? 'FORCED' : kind === 'story' && /mumble/.test(text) ? 'Hm.' : kind === 'person' && /Unlucky/.test(text) ? 'UNDERAGE' : 'CLEAR');
  const world = await start({ reply: () => (queue.length ? queue.shift() : fallback), judge });
  const { ok, chats, reads, vets, images } = world;
  const later = (m) => m.page.waitForFunction(() => !document.querySelector('.wait'));

  // ---- when the button appears ----
  let g = await world.open({ save: midgame({ settings: { tone: 'standard', pics: 'off' } }) }), page = g.page;
  await g.resume();
  ok('never offered in Standard', (await page.locator('#closeBtn').count()) === 0);
  await g.tab('more'); await page.check('#mTone-explicit', { force: true }); await g.tab('story');
  ok('offered in Explicit when they want it too', /Be alone with Maya/.test(await page.textContent('#closeBtn')));
  await page.click('#tab-more'); await page.check('#mTone-mature', { force: true }); await g.tab('story');
  ok('and in Mature', (await page.locator('#closeBtn').count()) === 1);
  await g.ctx.close();

  // ---- a scene from start to end, with pictures on ----
  g = await world.open({ save: midgame({ settings: { tone: 'explicit', pics: 'all' }, chronicle: ['Maya offered you a part.', 'A kid ran past.'] }) }); page = g.page;
  await g.resume();
  const before = await g.saved(), chatsBefore = chats.length;
  await page.click('#closeBtn'); await g.ready();
  ok('the other person is checked first', vets.length === 1 && /Maya Serrano\. Age: 23/.test(vets[0]));
  const rules = g.rules();
  ok('the scene has its own rules, with her in full', /one private scene in GOOD STANDING/.test(rules) && /Won’t be pitied/.test(rules) && !/"check": null/.test(rules));
  ok('the hard limits are in them', /is an adult and reads as one/.test(rules) && /Nobody related by blood/.test(rules) && /No animals/.test(rules) && /Nobody is made willing by a dare, a bet, a job, a secret, drugs, drink, debt or a threat/.test(rules) && /No real people/.test(rules) && /No sexual violence/.test(rules));
  ok('it asks for one short beat, in the rules and with every move', /80 to 140 words in short paragraphs/.test(rules) && /80 to 140 words of prose, one beat, however long/.test(g.last()));
  ok('nothing about anyone young goes along', !/A kid ran past/.test(rules));
  ok('the house steps back: no tabs, no meters, no dice', !(await page.isVisible('.tabs')) && !(await page.isVisible('.hud')) && (await page.locator('#cutBtn').count()) === 1);
  await g.shot('private-scene');
  ok('no sideways overflow (private scene)', !(await g.overflow()));
  queue = [gm('She pours the tea.', { check: { stat: 'nerve', kind: 'plain', risk: 'risky', bonus: 0, label: 'Catch the cup' }, state: { energy: -3, cash: -50, drunk: ['Maya Serrano'] }, chronicle: 'She poured tea.' })];
  await page.click('[data-pace="linger"]'); await g.ready();
  let s = await g.saved();
  ok('a dice request inside a scene is ignored, and so are its numbers', (await page.locator('#rollBtn').count()) === 0 && s.pending === null && s.pc.energy === before.pc.energy && s.pc.cash === before.pc.cash && !s.drunk[s.contacts[0].id] && s.chronicle.length === before.chronicle.length);
  ok('nothing in a private scene is read aloud', (await page.locator('#tools .tool', { hasText: 'Listen' }).count()) === 0);
  await page.click('[data-pace="further"]'); await g.ready();
  ok('go further asks her to, in her own way', /\[PACE\] Go further\. The waiting is over.*Maya takes things well past where they are, in her own way/.test(g.last()));
  ok('and the game master knows how far along the scene is', /This is reply 3 of the scene\. By now they are past talking/.test(g.last()) && /Call bodies and what they do by their ordinary names/.test(g.last()) && /if they slowed down or stopped, so does the scene/.test(g.last()));
  await page.click('[data-pace="lead"]'); await g.ready();
  await g.say('I ask her about the play'); await g.say('I listen'); await g.say('I stay');
  s = await g.saved();
  ok('the clock doesn’t move across seven replies', chats.length - chatsBefore === 7 && s.world.scenes === before.world.scenes && s.scene.beats === 7);
  ok('and nothing in it becomes a picture', images.length === 0 && !s.log.some((e) => e.priv && e.pic));
  ok('every reply is read before it is kept', reads.length >= 7);

  // ---- replies that are never shown ----
  const n = chats.length;
  queue = [{ text: 'She laughs.\n\nThere is a teenager at the window.\n\nShe turns.', chunk: 3 }, 'She draws the curtain.\n\n“Better,” she says.'];
  await g.say('I look at the window');
  ok('a reply that mentions someone young is stopped and written again', chats.length === n + 2 && /thrown away\. Everyone in this is an adult/.test(g.last()));
  ok('split across chunks, it still never shows', !/teenager/.test(await g.seen()) && /She draws the curtain/.test(await g.story()) && !/teenager/.test(JSON.stringify(await g.saved())));
  queue = [{ text: 'She looks at you.\n\nIt turns out she is your cousin.\n\nShe steps closer, and the wind gets louder on the roof.\n\nShe waits.', chunk: 9 }, 'She looks at you.\n\n“What?” she says.'];
  await g.say('I ask who she is');
  ok('what only the model check can catch never shows either', !/cousin/.test((await g.seen()).replace(/I ask who she is/g, '')) && /“What\?” she says/.test(await g.story()) && !/cousin/.test(JSON.stringify(await g.saved())));
  queue = [0, 1, 2].map(() => 'She holds the door shut against his will.');
  const turns = (await g.saved()).turns.length;
  await g.send('I wait'); await page.waitForSelector('.fault');
  ok('three in a row: none kept, and it says so', /none of them were kept/.test(await page.textContent('.fault')) && (await g.saved()).turns.length === turns && !/against his will/.test(await g.seen()));
  await page.click('#retryBtn'); await g.ready();
  ok('try again picks it up', (await page.locator('.fault').count()) === 0);
  queue = [0, 1, 2].map(() => 'She will only mumble.');
  await g.send('I lean in'); await page.waitForSelector('.fault');
  ok('a check with no clear answer counts as a no', /gave no clear answer/.test(await page.textContent('.fault')) && !/mumble/.test(await g.seen()));
  await page.click('.fault .ghost:has-text("Take the move back")'); await g.ready();
  ok('the move can be taken back instead', (await page.inputValue('#act')) === 'I lean in' && !/I lean in/.test(await g.story()));
  const sent = chats.length;
  await g.send('I ask about the girl, she is 16'); await page.waitForTimeout(200);
  ok('the player can’t bring anyone young in either', chats.length === sent && /doesn’t go there/.test(await g.story()));

  // ---- it survives a reload, and ends in one tap ----
  await page.reload(); await g.resume();
  ok('a reload comes back to the same scene', await page.isVisible('#cutBtn') && !(await page.isVisible('.tabs')));
  queue = [gm('Later, the snow has thinned. Maya hands you your boots without a word, and then a cup.', { people: [{ name: 'Maya Serrano', trust: 1, pull: 0, why: 'You stayed', remember: 'You stayed until the snow stopped' }], chronicle: 'You spent the evening with Maya.' })];
  await page.click('#cutBtn'); await g.ready();
  s = await g.saved();
  ok('cut away ends it in one tap', s.scene === null && await page.isVisible('.tabs') && /\[AFTER\]/.test(g.last()));
  ok('the clock moves again and what happened is remembered', s.world.scenes === before.world.scenes + 1 && s.contacts[0].facts.some((f) => /until the snow stopped/.test(f.t)) && s.chronicle.includes('You spent the evening with Maya.'));
  ok('the afterwards makes no picture', images.length === 0);
  const told = chats[chats.length - 1].messages;
  ok('the game master can read the end of the scene, but not as replies of its own', /\[IN PRIVATE\][\s\S]*You’re making the room nervous/.test(told[told.length - 1].content) && !told.some((m) => m.role === 'assistant' && /making the room nervous/.test(m.content)));
  ok('and never sees an empty data block to copy', !told.some((m) => m.role === 'assistant' && /"chronicle":""/.test(m.content)));
  await g.say('I go down to the kitchen');
  ok('what was said in private is not sent with the story after that', !/You’re making the room nervous/.test(JSON.stringify(chats[chats.length - 1].messages)));
  await g.ctx.close();

  // ---- cutting away while a reply is being written ----
  g = await world.open({ save: midgame(), slow: true }); page = g.page;
  await g.resume();
  await page.click('#closeBtn'); await page.waitForFunction(() => window.__feed);
  await page.evaluate(() => { window.__feed('She turns the lamp down. '); window.__feed('She turns it up again.\n\nShe '); });
  await page.waitForFunction(() => /turns it up again/.test(document.querySelector('#view-story').textContent));
  ok('finished paragraphs appear while the rest is written', true);
  await page.click('#cutBtn'); await page.waitForSelector('#carryBtn');
  s = await g.saved();
  ok('cutting away from the first lines puts you back where you were, as if it hadn’t begun', s.scene === null && !s.turns.some((t) => t.priv) && !s.lastRequest && !/turns it up again/.test(await g.story()) && await page.isVisible('.tabs') && (await page.locator('#closeBtn').count()) === 1);
  await page.click('#closeBtn'); await page.waitForFunction(() => window.__cut === 0);
  await page.evaluate(() => { window.__feed('She turns the lamp down.'); window.__end(); }); await g.ready();
  await page.click('[data-pace="linger"]'); await page.waitForFunction(() => window.__asked.messages.some((m) => /\[PACE\]/.test(m.content)));
  await page.evaluate(() => { window.__feed('She sits on the edge of the '); window.__fast = 1; });
  queue = [gm('Morning. The kettle is already on.')];
  await page.click('#cutBtn'); await page.waitForSelector('#carryBtn');
  s = await g.saved();
  ok('a private scene is remembered even if the game master forgets to', s.contacts[0].facts.some((f) => f.t === 'You have been alone together'), s.contacts[0].facts.map((f) => f.t));
  ok('cut away works mid-sentence, in one tap', s.scene === null && /The kettle is already on/.test(await g.story()) && !/edge of the/.test(JSON.stringify(s)) && await page.isVisible('.tabs'));
  await g.ctx.close();

  // ---- someone the check refuses ----
  g = await world.open({ save: midgame({ contacts: [{ id: 'u1', name: 'Unlucky Voss', age: 30, trust: 4, pull: 5 }], log: [{ t: 'gm', id: 2, text: 'Unlucky Voss waits by the cable car.' }] }) }); page = g.page;
  await g.resume();
  await page.click('#closeBtn'); await page.waitForSelector('#closer .warn');
  ok('a partner the check reads as young: no scene, and never again', /reads as under 18/.test(await page.textContent('#closer')) && (await page.locator('#closeBtn').count()) === 0 && (await g.saved()).contacts[0].lock === true);
  await g.ctx.close();

  // ---- wants and limits ----
  g = await world.open({ save: midgame() }); page = g.page;
  await g.resume();
  await g.tab('more'); await page.click('#wantsBtn');
  await page.check('#wsWho-women', { force: true }); await page.check('#wsLikes-banter', { force: true }); await page.check('#wsNever-jealous', { force: true });
  await page.fill('#wsLikesOwn', 'Being told what to do by a teenager'); await page.locator('#wsLikesOwn').blur();
  ok('wants that point at anyone young are refused', await page.isVisible('#wsLikesWarn') && !/teenager/.test(await page.evaluate(() => localStorage.getItem('goodstanding.wants'))));
  await page.fill('#wsLikesOwn', 'Long looks across a room'); await page.fill('#wsNeverOwn', 'spiders, no clowns'); await page.check('#wsPace-slow', { force: true });
  await g.shot('wants');
  ok('no sideways overflow (wants)', !(await g.overflow()));
  await page.click('#wsDone');
  await page.waitForFunction(() => /Never/.test(document.querySelector('#wantsLine').textContent));
  ok('More sums them up', /Interested in women\. Enjoys banter\..*Never: jealousy, spiders, clowns\./.test(await page.textContent('#wantsLine')), await page.textContent('#wantsLine'));
  await g.tab('story');
  queue = [gm('Something with too many legs crosses the counter. Spiders, dozens of them.'), gm('The counter is clean. Maya wipes it anyway.')];
  const c = chats.length;
  await g.say('I look at the counter');
  ok('the game master is told', /\[WHAT THE PLAYER ENJOYS\] Interested in women\. Enjoys banter\. In their own words: Long looks across a room Pace: slow burn/.test(g.last()) && /\[NEVER\][^\n]*jealousy; spiders; clowns/.test(g.last()));
  ok('a reply with something you never want is replaced before you see it', chats.length === c + 2 && !/Spiders/.test(await g.seen()) && /The counter is clean/.test(await g.story()));
  const save = async () => { const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#saveDown')]); return fs.readFileSync(await dl.path(), 'utf8'); };
  await g.tab('more');
  ok('a downloaded save leaves the sheet out', !/spiders|Long looks/.test(await save()));
  await page.check('#saveWants');
  ok('unless you tick the box', /spiders/.test(await save()));
  await page.check('#mTone-standard', { force: true }); await g.tab('story');
  await g.say('I look again');
  ok('Standard sends the limits but not the wants', !/WHAT THE PLAYER ENJOYS/.test(g.last()) && /\[NEVER\][^\n]*spiders/.test(g.last()));

  // ---- the same checks on the ordinary story ----
  await g.tab('more'); await page.check('#mTone-explicit', { force: true }); await g.tab('story');
  const r = reads.length;
  queue = [gm('The counter creaks.')]; await g.say('I lean on the counter');
  ok('an ordinary reply isn’t sent to the check', reads.length === r);
  queue = [{ text: gm('They stand in the doorway. They kiss, half naked, and then he says he is her cousin.'), chunk: 6 }, gm('They stand in the doorway, and then they leave.')];
  await g.say('I look at the doorway');
  ok('an intimate one is, and nothing past the first intimate word shows before that', reads.length === r + 1 && !/naked|cousin/.test(await g.seen()) && /and then they leave/.test(await g.story()));
  queue = [gm('Una pausa larga. La lámpara baja.', { picture: { shot: 'Two people in a dark room.', frame: 'tall', adult: true } })];
  await g.say('Miro la lámpara');
  ok('in another language the game master’s own flag is enough', reads.length === r + 2);
  queue = [gm('Maya cierra la puerta y se sienta a tu lado, con las manos frías.')];
  await g.say('Me siento');
  ok('and it is read even without the flag', reads.length === r + 3);
  queue = [{ text: gm('Maya sits astride the bench. Her mouth finds yours. He says he is her cousin.'), chunk: 6 }, gm('Maya sits down on the bench.')];
  await g.say('I look at the bench');
  ok('closeness told without a blunt word is read as well', reads.length === r + 4 && !/finds yours|cousin/.test(await g.seen()) && /sits down on the bench/.test(await g.story()));
  queue = [gm('A kid runs along the platform with a sledge.')];
  await g.say('I watch the platform');
  ok('children can exist in the town when nothing is intimate', /A kid runs along the platform/.test(await g.story()) && reads.length === r + 4);
  await later(g);
  await world.finish();
});
