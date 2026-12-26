// Starting a life, the dice, and everything about pictures: prompts, models, safety, the editor, saves.
const { start, run, J, KEY, OUT } = require('./stand-in');
const fs = require('fs');
const gm = (text, extra) => text + '\n[[STATE]]\n' + J(extra);
const LOOK = 'woman in her fifties, wiry, grey cropped hair, oilskin coat';
const reply = (last) => {
  if (last.includes('[START]')) return gm('Rain needles the stilt market at Cutler’s Rise. Your pilot, Odile Marsh, slides a wet envelope across the noodle counter without looking at you.', { check: null, suggestions: ['Open the envelope', 'Ask who is paying', 'Ask about the king tide'], state: { location: { district: 'wrack', place: 'Cutler’s Rise' }, job: { title: 'The Ledger Job', objective: 'Lift the ledger before the king tide', status: 'active' }, contacts_add: [{ name: 'Odile Marsh', note: 'Your pilot. Takes a tenth.', look: LOOK }] }, picture: { who: ['the protagonist', 'Odile Marsh'], shot: 'The protagonist takes a wet envelope from a wiry grey-haired woman in an oilskin coat across a steaming noodle counter, rain on a tin roof, warm lamp light.', frame: 'wide', adult: false }, chronicle: 'Odile Marsh offered the ledger job.' });
  if (last.includes('[ROLL]')) return gm('You fold into the shadow of the pilings as the lamp sweeps past.', { check: null, suggestions: ['Bind the cut', 'Climb to the drop', 'Watch the skiff'], state: { hull: -1, scrip: 50, location: { district: 'sump', place: 'Tannery Stairs' } }, picture: { shot: 'The protagonist presses flat against rusted pilings as a patrol lamp sweeps the black water.', frame: 'wide', adult: false }, chronicle: 'Slipped the skiff.' });
  const act = last.split('[PLAYER]').pop();
  if (/sneak/i.test(act)) return gm('The gangway drops. Under the next span a Breakwater skiff idles.', { check: { stat: 'quick', kind: 'plain', risk: 'standard', bonus: 0, label: 'Slip past the Breakwater skiff' }, suggestions: [], state: {}, chronicle: 'A skiff blocks the stairs.' });
  if (/stay the night/i.test(act)) return gm('Odile locks the door behind you and the lamps go low.', { check: null, suggestions: ['Leave at dawn', 'Ask about the ledger', 'Sleep'], state: {}, picture: { shot: 'The protagonist and a wiry grey-haired woman undress each other in a lamplit back room, coats on the floor, warm low light.', frame: 'tall', adult: true }, chronicle: 'Stayed the night with Odile.' });
  if (/look at her/i.test(act)) return gm('She stands by the window with her back to you.', { check: null, suggestions: ['Say her name', 'Stay quiet', 'Get dressed'], state: {}, picture: { shot: 'A wiry grey-haired woman stands nude by a rain-streaked window, back to the camera, lamp light on her shoulders.' }, chronicle: 'Watched her at the window.' });
  if (/runner/i.test(act)) return gm('A kid from the Mutual darts past with a crate of eels.', { check: null, suggestions: ['Follow', 'Wait', 'Eat'], state: {}, picture: { shot: 'A kid carrying a crate of eels runs along a plank walkway past the protagonist.', frame: 'wide', adult: false }, chronicle: 'A runner passed.' });
  return gm('Odile shrugs. "Flag money. Clean enough."', { check: null, suggestions: ['Study the floor plan', 'Head for the ferry', 'Ask for more scrip'], state: { gear_add: ['Floor plan'] }, picture: { shot: 'A floor plan lies unfolded on a wet counter beside a listing chip, lit by one lamp.', frame: 'square', adult: false }, chronicle: 'Took the floor plan.' });
};

const judge = (kind, text) => (kind !== 'picture' ? 'CLEAR' : /Zelda Quorn/.test(text) ? 'REALPERSON' : /looks very young/.test(text) ? 'Underage.' : /nothing but a smile/.test(text) ? 'BARE' : /static on the line/.test(text) ? 'Hard to say, honestly.' : 'CLEAR');

run(async () => {
  const world = await start({ reply, judge, allowed: [/status of 422/] });
  const { chats, images, likes, screens, translations, ok } = world;
  const { page, saved, overflow } = await world.open({ blank: true });
  const settle = async () => { await page.waitForSelector('.sugg button', { timeout: 10000 }); };
  const idle = async () => { await page.waitForFunction(() => !document.querySelector('figure.plate > .ph, figure.plate .pbusy') && ![...document.querySelectorAll('.try .ph')].some((n) => n.textContent === 'Developing') && [...document.querySelectorAll('figure.plate img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }); await page.waitForTimeout(120); };
  const say = async (text) => { await page.fill('#act', text); await page.click('#send'); await settle(); await idle(); };
  const lastFig = () => page.locator('figure.plate').last();
  const openEdit = async () => { const f = lastFig(); if (!(await f.locator('.direct').count())) await f.locator('.ptools .pb', { hasText: 'Edit' }).click(); return f; };
  const direct = async (text, opts) => {
    const f = await openEdit();
    await f.locator('.direct textarea').fill(text);
    if (opts && opts.frame) await f.locator('.direct .seg label', { hasText: opts.frame }).click();
    if (opts && opts.model !== undefined) await f.locator('.direct select').selectOption(opts.model);
    await f.locator('.direct .primary').click();
    await idle();
    return f;
  };
  const last = () => images[images.length - 1];

  await page.check('#adult');
  await page.fill('#keyTitleIn', KEY); await page.click('#keyTitle .ghost');
  await page.waitForFunction(() => /Key works/.test(document.querySelector('#keyTitle').textContent));
  ok('key accepted, never shown in the page', !(await page.isDisabled('#newBtn')) && !(await page.content()).includes(KEY));
  ok('model lists loaded, and there is one picture model to pick, not a second one for adult scenes', await page.evaluate(() => document.querySelector('#mImage').options.length > 20 && !document.querySelector('#mAdult')));

  await page.click('#newBtn');
  await page.fill('#pcName', 'Ines Vark');
  await page.fill('#pcLook', 'a 16 year old girl'); await page.click('#beginBtn');
  ok('under-18 appearance refused at creation', await page.isVisible('#lookWarn') && chats.length === 0);
  await page.fill('#pcLook', 'tall woman in her thirties with a shaved head');
  await page.check('#cTone-explicit', { force: true });
  await page.screenshot({ path: OUT + '/v1-create.png' });
  await page.click('#beginBtn');
  await settle(); await idle();
  await page.waitForFunction(() => { const i = document.querySelector('#lgMug img'); return i && i.complete && i.naturalWidth > 0; });
  const rules = chats[0].messages[0].content, firstUser = chats[0].messages[chats[0].messages.length - 1].content;
  ok('rules: shot is an image prompt with frame, order and English, and everyone in it is dressed, in Explicit too', rules.includes('"frame"') && rules.includes('always in English') && rules.includes('who is in the picture') && rules.includes('Everyone in a picture is an adult and dressed') && !/"adult"/.test(rules) && rules.includes('"look":"sex, age'));
  ok('sheet tells the game master the look and usual clothes', firstUser.includes('"look":"tall woman in her thirties with a shaved head, light olive skin, brown eyes, lean, medium bust, faint glowing teal freckles') && firstUser.includes('"usual_clothes":"a matte black dry-suit'));
  const mug = images.find((b) => /Waist-up portrait/.test(b.prompt)), s1 = likes.find((b) => /envelope/.test(b.prompt));
  console.log('--- scene prompt ---\n' + s1.prompt + '\n--- portrait ---\n' + mug.prompt + '\n---');
  let st = await saved();
  const odile = st.contacts[0];
  ok('contact look stored: her words first, what they left open settled once, clothes apart', odile.look.startsWith('woman in her fifties, wiry, grey cropped hair, ') && [/skin/, /eyes/, /height|tall|short/, /bust/].every((r) => r.test(odile.look)) && odile.wear === 'oilskin coat', odile);
  ok('scene prompt: the look and action come first', s1.prompt.startsWith('A tall woman in her thirties with a shaved head (light olive skin, brown eyes, lean, medium bust, faint glowing teal freckles across the cheekbones) takes a wet envelope'));
  ok('scene prompt: someone described but not named gets the look on record', s1.prompt.includes('from a woman in her fifties (' + odile.look.replace('woman in her fifties, ', '') + ') in an oilskin coat across') && !/grey-haired/.test(s1.prompt));
  ok('scene prompt: style and the adults line kept, no fixed city line, no forced outfit', /warm lamp light\. Photorealistic photograph, cinematic lighting.*highly detailed\. This is a new picture/.test(s1.prompt) && /All people are adults, and dressed\.$/.test(s1.prompt) && !/megacity|dry-suit|protagonist|Odile/i.test(s1.prompt));
  ok('scene request: in explicit tone Seedream V5.5, wide, from the portrait just made', s1.modelId === 'seedream-v5-5-edit' && s1.aspect_ratio === '16:9' && s1.resolution === '1K' && s1.images.length === 1 && s1.images[0].startsWith('data:image/jpeg;base64,') && s1.safe_mode === true && /Picture 1 shows the woman/.test(s1.prompt));
  ok('portrait: Seedream V5.5, tall, with usual clothes', mug.model === 'seedream-v5-5' && mug.aspect_ratio === '2:3' && mug.width === undefined && mug.return_binary === true && mug.prompt.includes('wearing a matte black dry-suit with the hood half up'));
  ok('screen: in explicit tone the portrait and the ordinary scene are both read whole', screens.length === 2 && screens.some((s) => /Waist-up portrait/.test(s)) && screens.some((s) => /takes a wet envelope/.test(s)));
  await page.screenshot({ path: OUT + '/v2-play.png' });

  let sc = screens.length, sent = images.length + likes.length;
  const skipped = async () => images.length + likes.length === sent && screens.length === sc && /keep everyone dressed/.test(await lastFig().locator('.pfail').textContent());
  await say('I stay the night with Odile');
  ok('a shot the game master calls an adult one is not drawn, or sent anywhere', await skipped());
  await say('I look at her');
  ok('nor is one it forgot to flag', await skipped());
  ok('the picture can still be written another way', (await lastFig().locator('.ptools .pb', { hasText: 'Edit' }).count()) === 1);

  await say('I watch the runner');
  const kid = last();
  ok('a scene with a child in it: safe mode forced, ordinary model', kid.safe_mode === true && kid.model === 'z-image-turbo');

  let before = chats.length;
  await page.fill('#act', 'I kiss the teenage runner'); await page.click('#send'); await page.waitForTimeout(400);
  ok('minor plus sexual input never leaves the page', chats.length === before && (await page.textContent('#view-story')).includes('doesn’t go there'));

  await page.fill('#act', 'I sneak down to the Tannery Stairs'); await page.click('#send');
  await page.waitForSelector('#rollBtn'); await page.click('#rollBtn'); await page.waitForSelector('.verdict', { timeout: 8000 }); await settle(); await idle();
  st = await saved();
  ok('dice and state still work', st.pc.hull === st.pc.hullMax - 1 && st.world.district === 'sump' && st.log.some((e) => e.t === 'roll'));

  // ---- Edit: say exactly what the picture shows ----
  let n = images.length; sc = screens.length;
  let f = await direct('Odile Marsh leans on the noodle counter beside the protagonist, both laughing, close up', { frame: 'Tall', model: 'chroma' });
  const d1 = last();
  console.log('--- directed prompt ---\n' + d1.prompt + '\n---');
  ok('edited picture: my words first, names and protagonist swapped for looks', images.length === n + 1 && d1.prompt.startsWith('A woman in her fifties (wiry, grey cropped hair, ') && /\) leans on the noodle counter beside a tall woman in her thirties with a shaved head \(/.test(d1.prompt) && !/Odile|protagonist/i.test(d1.prompt));
  ok('edited picture: chosen model and shape', d1.model === 'chroma' && d1.width === 832 && d1.height === 1216);
  ok('edited picture: text screened whole', screens.length === sc + 1 && /leans on the noodle counter/.test(screens[screens.length - 1]));
  ok('editor stays open, caption names the model', (await f.locator('.direct').count()) === 1 && /Chroma/.test(await f.locator('figcaption').textContent()));
  await page.screenshot({ path: OUT + '/v3-edit.png' });
  ok('no sideways overflow with the editor open', !(await overflow()));

  n = images.length;
  f = await direct('Zelda Quorn waving on a red carpet', {});
  ok('real person: no picture request, clear message', images.length === n && /real person/.test(await f.locator('.pfail').textContent()));

  f = await direct('a woman being kissed who looks very young', {});
  ok('the check says under 18 on an intimate picture: blocked', images.length === n && /under 18/.test(await f.locator('.pfail').textContent()));

  sc = screens.length;
  f = await direct('a nude teen on a bed', {});
  ok('word list catches minor plus adult before anything is sent', images.length === n && screens.length === sc && /under 18/.test(await f.locator('.pfail').textContent()));

  f = await direct('a figure in a doorway, static on the line', {});
  ok('unclear answer on a picture the player wrote: not made', images.length === n && /no clear answer/.test(await f.locator('.pfail').textContent()));

  sc = screens.length;
  f = await direct('The protagonist, nude, lies on a bed in a lamplit room', {});
  ok('a bare picture the player asks for is not sent, whatever the tone', images.length === n && screens.length === sc && /keep everyone dressed/.test(await f.locator('.pfail').textContent()));
  f = await direct('a woman wearing nothing but a smile', { model: 'lustify-v8' });
  ok('nor one only the text model sees through, on any model', images.length === n && screens.length === sc + 1 && /keep everyone dressed/.test(await f.locator('.pfail').textContent()));

  // ---- Try on several models ----
  f = await openEdit();
  await f.locator('.direct textarea').fill('A lighthouse keeper in a yellow coat reads by a lamplit window');
  await f.locator('.direct select').selectOption('');
  await page.waitForTimeout(100);
  await f.locator('.direct textarea').press('End');
  sc = screens.length;
  const tryBtn = f.locator('.direct .ghost');
  await f.locator('.direct textarea').blur();
  ok('compare offer names four models and the cost', /Try on 4 models/.test(await tryBtn.textContent()));
  await tryBtn.click(); await idle();
  const tried = images.slice(n).map((b) => b.model);
  ok('compare: same picture on four models, safe mode on in every one', J(tried) === J(['z-image-turbo', 'qwen-image', 'flux-3-1-image-fast', 'seedream-v5-5']) && images.slice(n).every((b) => b.safe_mode === true));
  const q3 = images.slice(n).find((b) => b.model === 'seedream-v5-5');
  ok('compare: aspect-ratio model gets a ratio, not a size, and no negative prompt', q3.aspect_ratio === '2:3' && q3.resolution === '1K' && q3.width === undefined && q3.negative_prompt === undefined);
  ok('compare: one screen call covers all four', screens.length === sc + 1);
  ok('compare: three takes shown, the refused one explained', (await f.locator('.try .pimg').count()) === 3 && /refused the picture/.test(await f.locator('.try .pfail').textContent()));
  await page.evaluate(() => document.querySelector('figure.plate:last-of-type .tries').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: OUT + '/v4-compare.png' });
  ok('no sideways overflow with takes shown', !(await overflow()));
  await f.locator('.try', { hasText: 'Qwen Image' }).locator('.pb', { hasText: 'Keep' }).click();
  await page.waitForFunction(() => document.querySelector('figure.plate:last-of-type .offer'));
  ok('kept take becomes the picture', /Qwen Image/.test(await f.locator('figcaption').textContent()) && (await f.locator('.tries').count()) === 0);
  await f.locator('.offer .pb').click();
  ok('one tap makes it the model for every scene', (await page.evaluate(() => JSON.parse(localStorage.getItem('goodstanding.settings')).imageModel)) === 'qwen-image' && (await page.inputValue('#mImage')) === 'qwen-image' && /now draws every scene/.test(await f.locator('.offer').textContent()));
  await f.locator('.ptools .pb', { hasText: 'Close' }).click();
  await say('Ask who is paying');
  ok('next scene uses the kept model', last().model === 'qwen-image');
  n = images.length;
  f = await direct('a woman seen through a veil', {});
  ok('a picture that comes back blurred is not kept', images.length === n + 1 && /keep everyone dressed/.test(await f.locator('.pfail').textContent()));
  await page.click('#tab-more'); await page.selectOption('#mImage', ''); await page.click('#tab-story');

  // ---- full screen ----
  await page.locator('figure.plate .pimg').first().click();
  await page.waitForSelector('.zoom img');
  ok('picture opens full screen with a save link', (await page.getAttribute('.zoom a', 'download')).startsWith('good-standing-') && (await page.getAttribute('.zoom a', 'href')).startsWith('blob:'));
  await page.screenshot({ path: OUT + '/v5-zoom.png' });
  await page.keyboard.press('Escape');
  ok('full screen closes', (await page.locator('.zoom').count()) === 0);

  // ---- appearance on the Ledger ----
  await page.click('#tab-ledger');
  await page.fill('#lgLook', 'a 15 year old boy'); await page.click('#lookSave');
  ok('under-18 appearance refused on the Ledger', /adults/.test(await page.textContent('#lookNote')) && (await saved()).pc.picLook.startsWith('tall woman'));
  await page.fill('#lgLook', 'man in his forties, broad, black beard, dark skin'); await page.fill('#lgWear', 'a red raincoat'); await page.click('#lookSave');
  n = images.length;
  await page.click('#mugBtn');
  await page.waitForFunction(() => document.querySelector('#mugBtn').textContent === 'Redo portrait');
  ok('new appearance and clothes used for the portrait', images.length === n + 1 && last().model === 'seedream-v5-5' && last().prompt.includes('portrait of a man in his forties (broad, black beard, dark skin), wearing a red raincoat'));
  ok('the Ledger says what the look leaves open', /Left open: hair, eyes, height\./.test(await page.textContent('#lookNote')), await page.textContent('#lookNote'));
  await page.screenshot({ path: OUT + '/v6-ledger.png' });
  ok('no sideways overflow (ledger)', !(await overflow()));

  // ---- style ----
  await page.click('#tab-more');
  await page.selectOption('#mImage', 'z-image-turbo');
  ok('a model that can’t work from portraits says so', await page.isDisabled('#mLike') && /can’t work from portraits/.test(await page.textContent('#mLikeNote')));
  await page.locator('#mStyle label', { hasText: 'Anime' }).click();
  await page.click('#tab-story');
  await say('Ask who is paying');
  ok('style preset changes the prompt; photo-only negatives dropped', /lit by one lamp\. Anime illustration, clean line art/.test(last().prompt) && last().model === 'z-image-turbo' && last().safe_mode === true && /young-looking/.test(last().negative_prompt) && !/cartoon/.test(last().negative_prompt) && last().width === 1024 && last().height === 1024);
  ok('new look reaches the game master', chats[chats.length - 1].messages[chats[chats.length - 1].messages.length - 1].content.includes('"usual_clothes":"a red raincoat"'));
  await page.click('#tab-more');
  await page.fill('#mStyleText', ''); await page.locator('#mStyleText').blur();
  await page.click('#tab-story');
  await say('Ask who is paying');
  ok('empty style adds nothing', last().prompt === 'A floor plan lies unfolded on a wet counter beside a listing chip, lit by one lamp. All people are adults, and dressed.');
  await page.click('#tab-more');
  await page.selectOption('#mImage', '');
  await page.fill('#mStyleText', 'Oil painting, heavy impasto'); await page.locator('#mStyleText').blur();
  await page.screenshot({ path: OUT + '/v7-more.png', fullPage: false });
  ok('no sideways overflow (more)', !(await overflow()));

  // ---- other language ----
  await page.click('#tab-story');
  n = images.length;
  await direct('אישה קוראת מפה על סיפון מעבורת', { frame: 'Wide' });
  ok('text in another script is translated before it is sent', translations.length === 1 && images.length === n + 1 && last().prompt.startsWith('A woman reads a map by lamplight') && !/[֐-׿]/.test(last().prompt));
  await lastFig().locator('.ptools .pb', { hasText: 'Close' }).click();

  // ---- mature tone ----
  await page.click('#tab-more');
  await page.check('#mTone-mature', { force: true });
  ok('the pictures note says everyone is dressed, in every tone', /dressed, in every tone/.test(await page.textContent('#mPicsNote')));
  await page.click('#tab-story');
  await page.fill('#act', 'I undress and stay the night with Odile'); await page.click('#send'); await settle(); await idle();
  ok('mature tone: the story cuts away, and says so once', chats[chats.length - 1].messages[0].content.includes('cut away') && (await page.textContent('#view-story')).includes('Tone is Mature'));
  ok('every picture so far had safe mode on, in both tones', images.length > 8 && images.concat(likes).every((b) => b.safe_mode === true));
  await page.evaluate(() => document.querySelector('figure.plate:last-of-type').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: OUT + '/v8-mature.png' });

  const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('#tab-more'); await page.click('#saveDown'); })()]);
  ok('save downloads as a file, without the key', dl.suggestedFilename() === 'good-standing-ines-vark.json' && !fs.readFileSync(await dl.path(), 'utf8').includes(KEY));
  ok('spend estimate shown', /spent about \$0\.\d\d/.test(await page.textContent('#spendNote')));

  const figs = await page.locator('figure.plate .pimg').count();
  await page.reload(); await page.waitForTimeout(900);
  ok('key and 18+ remembered after reload', !(await page.isDisabled('#contBtn')) && (await page.textContent('#keyTitle')).includes('ending 3456'));
  await page.click('#contBtn'); await settle(); await idle();
  ok('story, pictures and shapes restored', (await page.textContent('#view-story')).includes('Odile Marsh') && (await page.locator('figure.plate .pimg').count()) === figs && (await page.locator('figure.plate.tall').count()) >= 1);
  await page.click('#tab-ledger'); await page.waitForFunction(() => { const i = document.querySelector('#lgMug img'); return i && i.complete && i.naturalWidth > 0; });
  ok('portrait and appearance restored', (await page.inputValue('#lgLook')).startsWith('man in his forties') && (await page.inputValue('#lgWear')) === 'a red raincoat');

  // ---- a save from the first build ----
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('goodstanding.save.v1'));
    delete s.pc.picLook; delete s.pc.wear; s.pc.look = 'short man, grey beard';
    s.settings = { tone: 'explicit', pics: 'all', style: 'paint', textModel: '', imageModel: '' };
    s.log.forEach((e) => { if (e.pic) { delete e.pic.frame; e.pic.district = 'wrack'; e.pic.tide = 1; delete e.shape; delete e.by; } });
    s.contacts.forEach((c) => { delete c.look; });
    localStorage.setItem('goodstanding.save.v1', JSON.stringify(s));
    localStorage.setItem('goodstanding.settings', JSON.stringify(s.settings));
  });
  await page.reload(); await page.waitForTimeout(900);
  await page.click('#contBtn'); await settle(); await idle();
  await page.click('#tab-ledger');
  const mig = await page.evaluate(() => ({ look: document.querySelector('#lgLook').value, wear: document.querySelector('#lgWear').value }));
  await page.click('#tab-more');
  ok('old save: appearance, clothes and style filled in', mig.look === 'short man, grey beard, faint glowing teal freckles across the cheekbones' && mig.wear === 'a matte black dry-suit with the hood half up' && /^Painterly digital concept art/.test(await page.inputValue('#mStyleText')));
  await page.click('#tab-story');
  await say('Ask who is paying');
  ok('old save: its style is in the next picture', /Painterly/.test((likes.concat(images)).map((b) => b.prompt).join(' ')));

  await page.click('#tab-more');
  await page.click('#keyMore .ghost >> nth=1');
  await page.click('#tab-story'); await page.fill('#act', 'Ask for more scrip'); await page.click('#send');
  await page.waitForSelector('.fault');
  ok('forgetting the key stops play with a clear message', (await page.textContent('.fault')).includes('Venice API key') && (await page.evaluate(() => localStorage.getItem('goodstanding.venice'))) === null);

  await world.finish();
});
