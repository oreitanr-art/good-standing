# Good Standing: the code plan

Written for Claude Code. Work through one stage at a time, in order, and stop at the end of each so the owner can play it. `CLAUDE.md` holds the rules, and they win over anything here. `DESIGN.md` says what each thing is for.

| Stage | What the owner gets | State |
| --- | --- | --- |
| 0 | A renamed engine with its own saves, dressed-only pictures, the story data and its tests | Done |
| 1 | The house replaces the drowned city: new people, clock, stats, dice, prompt, and a light look of its own | Done, build 0.2 |
| 2 | Week 1, fun to play: the Dare Jar, drink, plain backdrops | Built and tested on the stand-in, build 0.4. Not done until the owner has played week 1 |
| 3 | A house that lives without you: ties, agreements, house chat, Rumour, Scrutiny | |
| 4 | Weeks 1 to 7: events, Open Doors, *Small Hours*, laundry, group scenes | |
| 5 | Weeks 8 to 12: the leak, clues, the hearing, four endings | |
| 6 | Movement, sound and voices, then a full term on live Venice | |
| 7 | Optional: a direct ElevenLabs key | |

## How to work

- **Start of a stage:** read `CLAUDE.md`, `DESIGN.md` and the stage. Run `npm test` once so you know it was green.
- **During:** small commits on a branch. After a failure, re-run only the file that failed.
- **End:** `npm test` green, screenshots at 390 px looked at, the state table above updated, and a short note to the owner: what to try, what you changed from the plan, anything still open.
- **Never as part of a stage:** a live Venice or ElevenLabs call without the owner's yes, a change to a safeguard, or a start on the next stage.

Every stage ends with these still true. They are tested already; keep them green:

- [ ] Nobody under 21 can be a partner, and an age never goes up (`people.test.js`).
- [ ] Every picture request has safe mode on, and a bare shot is never sent (`pictures.test.js`).
- [ ] Private and intimate text has no Listen button (`private.test.js`, `controls.test.js`).
- [ ] A private scene starts only from a tap, and Cut away ends it (`private.test.js`).
- [ ] The word lists in `limits.js` are no looser than at stage 0.
- [ ] The file never calls a server, a life survives a cleared browser at the address, and what the server holds can't be read (`safe.test.js`, `server.test.js`).

---

## Stage 0. The starter (done)

- Storage keys start with `goodstanding.`, the picture database is `goodstanding`, and built files and downloads are renamed.
- `pictures.js` and `venice.js`: one picture model, no adult route, `safe_mode: true` always, `isBare()` in `paint()`, and a `BARE` verdict from the text check, which now reads every picture's text.
- `voice.js`: `Voice.may(entry)` says no to private and intimate text.
- `src/story/cast.js`, `world.js` and `term.js`: written and checked by `test/story.test.js`. Not in the page yet.

---

## Stage 1. The house replaces the city

**Prompt to paste:** *Read CLAUDE.md, docs/DESIGN.md and docs/CODE_PLAN.md. Do stage 1 and nothing beyond it. Run the tests, show me screenshots at phone size, and tell me what to try.*

### What came out differently

- **The look.** The owner turned down the dark colours this stage first asked for: too close to Kingtide. The page is light and fun instead, with a look of its own (1.7, and `DESIGN.md`).
- **Storage names.** The current life is `goodstanding.save.v2` and the shelf `goodstanding.life.v2.<id>`. Lives from the starter, which played Kingtide's city, stay under the older v1 names: never opened, never overwritten, never deleted. A note on the title says so.
- **`fileHandedOver`** is worked out again whenever a life is loaded, from Imogen's third turning point and the week, so a file can't claim it.
- **After week 12** the hours go on without big nights, until stage 5 gives the term its ending.
- **Imogen** arrives in week 5 (`from` in `cast.js`). Before that nothing in a reply can bring her in.
- **Amber and Dot** have names that are ordinary words. `mentions()` tells "an amber light" and "a dot of paint" from the people.
- **`drunk`** covers asleep as well, and wears off after three scenes.
- **A life with a hole in its story** stays closed, exactly as it is, instead of being mended without a word.
- **The motion switch** is gone from the settings, because nothing on the page moves by itself. It comes back in stage 6 with the snow.

### 1.1 Swap the data

1. Split `src/js/world.js`. Its settings half (`NAMES`, `TONES`, `PICS`, `SPEEDS`, `STYLES`, `STYLE`, the `LS_` names, `fixSettings`) goes into a new `src/js/settings.js`. Delete the story half.
2. In `src/index.html`, include `js/settings.js`, then `story/world.js` and `story/term.js` in place of `js/world.js`, `js/clock.js` in place of `js/tide.js`, and `story/cast.js` in place of `js/cast.js`. Delete the three old files.
3. Replace the six Port Marrow `asset art/...` portrait lines with the ten in `cast/`. `assetBlob(key)` goes by the file name alone, without its folder, so no two assets may share a name.
4. Replace `NAMES` with ordinary names for adults that aren't taken by the cast. Replace `ORIGIN_LOOK` with nothing, and `CALLING_LOOK` with everyday clothes for the five callings.

### 1.2 The state

```js
// state.js, newState()
v: 2, game: 'good-standing',
world: { scenes: 0, place: 'common', spot: 'The common room' },   // place: a key of PLACES. spot: the words shown
flags: { down: false, inspected: 0, nicknamed: false, fileHandedOver: false },
drunk: { me: 0 },              // until which scene someone is drunk: me, or a person's id
agreements: {},                // id -> 'casual' | 'open' | 'exclusive'. Missing means nothing said
ties: TIES.map((t) => t.warm), // stage 3 moves them
jar: { drawn: [], own: [], on: null },
chat: [], columns: [],
secret: '',                    // 'amber' | 'sofia' | 'theo', picked in beginGame
hearing: { money: 0, members: 1, record: 2, proof: 0 }
// the character: stats { nerve, charm, wits, hustle, heart }, energy, energyMax, rumour, scrutiny, cash
```

- Put every field in now, even those a later stage fills, so that a save made in stage 1 loads in stage 5.
- `hydrate()` checks each one: keys that exist, numbers clamped, unknown people dropped.
- A file that isn't a Good Standing save (`game` missing or different) is refused with a clear message. A Kingtide save must not open.
- `NOT_STORY` in `history.js` lists what Undo leaves alone. None of the new fields belong in it.

### 1.3 The clock

`src/js/clock.js`, built on `story/term.js`:

```js
const nowAt = () => clockAt(state.world.scenes);
const placeNow = () => PLACES[state.world.place] || PLACES.common;
const levelNow = () => levelAt(nowAt(), placeNow().off);
const isOpen = (key) => { const p = PLACES[key], at = nowAt(); return !!p && !p.shut.includes(at.slot.hour) && at.week.n >= (p.from || 1); };
function passScene() { /* scenes + 1. A new slot: a line in the story, an event for the game master, a sound. A new week: its clause and event */ }
function clockSentence() { /* for [SCENE]: week, slot, hour, what the hour does to a roll, scenes left in the slot, closed places */ }
```

- `passScene()` takes the place of `state.world.scenes++` and `turnTide()` in `game-master.js`. Private scenes still don't move the clock.
- Origin `final` has a perk: the stacks are never shut to them.
- After scene 144 the term is over. Until stage 5, say so kindly and let play go on.

### 1.4 Dice

In `dice.js` and `normCheck()`:

- `stat`: `nerve|charm|wits|hustle|heart`. `kind`: `mischief|focus|plain`, using `MISCHIEF_MOD[levelNow()]` and `FOCUS_MOD[levelNow()]`.
- `surge` becomes `twist`: `isTwist([d1, d2], levelNow())`. The game master hears `TWIST`: something nobody planned happens as well, kind on CLEAN, awkward on MESSY, worse on BAD. A twist never decides for somebody that they want someone.
- Totals and thresholds stay the same.

### 1.5 The game master

Rewrite `gm-prompt.js`. Keep the shape: world, people, how to run it, content, reply format, example.

- **World:** build it from `CANON` and `PLACES`, not from a second copy. The Campus tab reads the same data.
- **People:** `castLines()` as now, plus the first line of who is off limits and why.
- **Consent:** keep `CONSENT` word for word, with "the Tide, an Undertone's voice" replaced by "a dare, a bet, a job, a secret", then add:
  - *Everyone in this story is 21 or over and reads as an adult in looks, talk and behaviour. Say nothing about anyone's childhood, school days or younger years.*
  - *When someone is drunk or asleep, nothing goes past flirting. Play the comedy, the walk home and the morning after.*
  - *Nobody watches or overhears an intimate moment for fun unless they were invited.*
  - *A dare or bet binds only people who agreed to it before it was drawn.*
- **Heat:** *When trust and pull are both 3 or more, that person stops circling. They start things, say plainly what they want, and come looking. They still have moods, a day of their own and a line they hold, and "not yet" is an answer.* Send this only for people it is true of, in their entry under [PEOPLE HERE].
- **Tone:** comedy first. Rewrite the three tone lines in `rulesText()`, which say "noir". The worn-out phrases list stays.
- **State block:** `energy`, `rumour`, `scrutiny`, `cash`, `gear_add`, `gear_remove`, `conditions_add`, `conditions_remove`, `contacts_add`, `location: {"place":"<key of PLACES>","spot":"short name"}`, `job`, and `drunk: ["name"]`, with "the protagonist" for the player.
- **Example:** a new one, set in the house, on the new fields. Small, funny, nothing intimate.
- `tidy()`, `IN_STATE` and `applyState()` in `game-master.js` follow the same list. An unknown place falls back to where they were.

Also reword the noir and tide lines in `private.js`, `tale.js`, `watch.js` ("magic, the Tide, a compelling voice" becomes "a dare, a bet"), `wants.js`, `venice.js` and `people.js`. Find them with:

```
grep -rniE "tide|salt|scrip|hull|wreck|noir|port marrow|undertone|breakwater|dows|sump|crown" src/js src/screens
```

### 1.6 Two people the engine doesn't know how to treat yet

`canPartner(p)` in `people.js` gets one more condition, and everything else already goes through it:

```js
const freeTo = (p) => { const c = p.cast && castBy(p.cast); return !c || !c.partner || (c.partner === 'file' && state.flags.fileHandedOver); };
const canPartner = (p) => !!p && !p.lock && p.age >= PARTNER_AGE && freeTo(p);
```

- Dot's pull stays 0. Imogen's can grow to 2 before the file is handed over, and the private button isn't offered.
- `arcOf()` must cope with Dot's empty arc, and `wantAfter()` with her empty `end`.
- `open: ''` means that person can't be the start of a life. Leave them off the "Someone to meet early" cards.
- `fileHandedOver` is set by the app when Imogen's third turning point ends well, or in week 10. It is never set because a reply says so.

### 1.7 Screens

- **HUD:** Energy, Rumour, Scrutiny, Cash. The tide chip becomes the clock chip: "Week 3 · Late", with a mark on big nights.
- **City tab becomes Campus:** the week and its clause, what the hour does to a roll, places with open or shut, then the canon. Delete the city drawing.
- **Create:** origins, callings, five stats, who to meet, opening. The form asks the character's age as now, 21 or over.
- **The look:** white walls, loud doors. Pages are white with dark plum type. Every place paints the top of the page in its own colour with its own wallpaper, which gets dusky in the evening and purple late, with bunting on a big night (`backdrop.js`, `shell.css`). Every person has an arched door in their own paint (`door` in `cast.js`), and the paint follows them. Caprasimo for headings and Gabarito for the rest. Every text colour is checked against what is behind it.
- **Voices:** `VOICE_SET` reads `c.voice.kokoro` and `c.voice.eleven` from the cast, so there is one list.

### 1.8 Tests

- `stand-in.js`: a `midgame()` save in the house, with Maya and Lexi in place of Ines and Juno, and the new state block.
- Go through the browser tests one file at a time and move them to the new world. What each check is *for* stays the same.
- New `test/house.test.js`: a Kingtide save is refused; the clock moves two scenes to a slot and holds still in a private scene; a mischief roll gets +2 on a big night and −1 by day; Dot never gets the button; Imogen gets it only after the flag; a drunk person never does.

**Done when:** `grep` from 1.5 finds nothing in `src/`, all tests pass, both games keep separate saves in one browser, and the owner has started a life and met three people.

---

## Stage 2. Week 1, and fun

**Prompt to paste:** *Do stage 2 of docs/CODE_PLAN.md and nothing beyond it. The aim is that one evening in the house is fun. Show me screenshots and tell me what to try.*

- **The week's event.** `src/js/week.js`: when a week begins, its `event` and `clause` go to the game master as an [EVENT], and stay in [SCENE] as `this_week` until it has happened. The player can skip it: at the end of the week the game master is told to let them hear about it.
- **The Dare Jar.** `src/js/jar.js`, opened by a button in the common room:
  1. Draw from `daresFor(week, bold)`, not one of the last five. `bold` follows the tone: Standard 1, Mature 2, Explicit 3. A never on the wants sheet removes a dare.
  2. Show the card with **Do it** and **Pass, and do a chore**.
  3. If the dare has `with`, the player names someone who is present, awake and sober. The app asks the game master for that person's own answer first, `{"agrees": true|false, "says": "one line"}`. Anything unclear counts as no. A no costs nobody anything, and the player draws again.
  4. Doing it becomes the next move, with `[DARE]` in the message. The reward is cash or Rumour, or a true fact about somebody who offers one of their own.
  5. The player can write a dare. It goes through the word lists and `vetStory()`, and is marked `with` unless it plainly involves nobody.
- **Drink.** `drunk` in the state block sets `state.drunk[id] = scenes + 3`. `closeWith()` returns nobody while either of them is drunk, `beginPrivate()` checks again when tapped, and the prompt says who is drunk. Falling asleep works the same way, as a condition.
- **Energy and cash.** A late slot costs 1 energy, sleep gives 2. At 0 the character crashes: the next slot passes without them, and the game master tells them what they missed. Shifts and bets move cash.
- **Openings.** The three written ones in `HOOKS`, and eight that start with a person.

**Tests, `test/jar.test.js`:** passing costs a chore; no dare is drawn before its week; a `with` dare without a yes never becomes a move; a drunk or sleeping person can't be named; a written dare that trips a list isn't kept.

**As built, build 0.4:**

- Passing is the next move, `[CHORE]`, and takes a scene. `jar.chores` counts them. Nothing goes into the conditions, which hold eight and would lose the oldest.
- A yes is good for that dare and that scene, and is never saved. After a reload the person is asked again.
- A dare marked `close` is romantic and goes only to somebody who could be a partner, and so does any written dare that involves somebody.
- When the last energy goes at the start of a late slot, that slot is the one they miss. When it goes at any other time, they miss the next one.
- The dares the owner wrote on `main` are in `DARES`. Week 1 now has dares up to bold 2, so the story test was changed with it. Bold 3 still waits for week 2.
- The build stops on a script that can't start, and writes `index.html` in the root.

**Done when:** the owner has played week 1 on their phone and wants week 2. If not, fix this stage before building more.

---

## Stage 3. A house that lives without you

**Prompt to paste:** *Do stage 3 of docs/CODE_PLAN.md and nothing beyond it. Show me the house chat and the People page at phone size.*

- **The web**, `src/js/web.js`. `state.ties[i]` runs from −2 to 2. The reply may carry `"ties":[{"a":"name","b":"name","move":1,"why":"..."}]`, at most one a reply. When the player gains or loses trust or pull with someone, the people tied to them hear of it: a warm tie passes on half a step, a cold one the reverse. At the end of a week one tie moves by itself, picked by how far from 0 it is, and an [EVENT] says what happened. Draw the ties on the People page, in words, for people the player has met.
- **Agreements**, in `people.js`. Set only by `"agreed":{"name":"...","what":"casual|open|exclusive|over"}` after a scene in which both said it. Show it on the card. Breaking an exclusive one costs that person 2 trust and moves their ties, and they bring it up themselves.
- **House chat**, `src/js/chat.js` and a tab. One extra call to the text model at the end of each slot, at most 120 tokens: `[{"from":"Zoe","text":"...","to":"house|you"}]`, one to three messages. Each goes through the word lists, and none of them is intimate. The player can answer, which becomes their next move. Off in the settings with a note of what it costs. Until this is on, nothing is sent.
- **Rumour.** At 3 the game master proposes a nickname with a perk and a price, and the player accepts it or asks once for another. At 6 they are the story of the week, and it falls to 3.
- **Scrutiny.** At 5 there is an inspection in the next slot. Record −1, then Scrutiny 2.

**Tests, `test/web.test.js`:** ties stay inside −2 to 2; a tie can move in a week when the player did nothing; a reply can't set an agreement with someone who can't be a partner; a chat message that trips a list isn't shown.

**Done when:** two residents fall out or make up without the player causing it, and the owner hears about it in the chat.

---

## Stage 4. Weeks 1 to 7

**Prompt to paste:** *Do stage 4 of docs/CODE_PLAN.md and nothing beyond it. Start with Open Doors and Small Hours, and let me try those before group scenes.*

- **Weeks 2 to 7** run from `WEEKS`. Give each event three beats in `src/story/events.js`: how it opens, what can go wrong, what it leaves behind. Check them with `story.test.js` as the other data is.
- **Open Doors, week 3.**
  - Cards: `closed`, `talk`, `drink`, `dance`, `ask`. `ask` is the green one, and means "you may ask".
  - Each resident's card is worked out by the app from trust, pull, ties and their line, at the start of the evening while sober. No card is ever set by a dare or by another person.
  - A card can turn during the night. It turns to `closed` by itself when that person is asleep or drunk.
  - The player sets their own.
  - Knocking on `closed` gets a "no" through the door. `ask` offers the private button only if `closeWith()` would.
- **Small Hours**, `src/js/column.js`. One call at the end of each week, from the chronicle and never from private turns, 120 to 180 words. The prompt says: *Get things slightly wrong. Tease outfits, noises, timing and shoes. Never say or imply who slept with whom, and never describe an intimate moment.* Then:
  1. The word lists and `vetStory()` read it.
  2. The app rejects it if a sentence that names or plainly describes a resident trips `closeness()`.
  3. The player may strike one line. Residents may strike theirs: the app drops any line about someone who is on bad terms with Lexi.
- **Laundry.** Entering it late calls `laundryPick()` with the residents who are awake.
- **Bets**, weeks 5 and 6. Terms are agreed before the race by everyone they touch, in the `with` way of the Jar. A forfeit in public is silly; anything bolder is among invited people only.
- **Group scenes.** `state.scene = { who: [ids], beats, yes: { id: scene } }`. Migrate the old single `who` in `hydrate()`.
  1. Offered when each person passes `canPartner()`, is sober and awake, has pull 4 or more towards the player, and has a tie of 1 or more with each of the others. Exclusive agreements rule it out.
  2. `vetPerson()` reads each person. Then each is asked separately, in their own short exchange with a clear yes or no. Anything else is no.
  3. The button names everyone. The tap is the player's yes.
  4. The rules in `private.js` list each person in full and say: *Each of them can slow down, leave or stop it at any moment, and when one does, it stops.*
  5. One person's no, or Cut away, ends it for everybody, with an easy moment afterwards.
  6. A yes holds for that scene only.
  7. No pictures, no voice, nothing in the column.

**Tests:** `test/doors.test.js`: an asleep or drunk person's card reads closed; `ask` without the numbers gives no button. `test/column.test.js`: a column that names a couple is written again, then dropped. `test/group.test.js`: one missing yes and no scene starts; one stop ends it; a yes from last week doesn't count; an old save with one partner still loads.

**Done when:** the owner has played Open Doors night and a week's column made them laugh.

---

## Stage 5. Weeks 8 to 12

**Prompt to paste:** *Do stage 5 of docs/CODE_PLAN.md and nothing beyond it. Prove with a test that the leak's name never reaches the prompt early.*

- **The secret**, `src/js/secret.js`. `beginGame()` picks from `LEAKS`. All three have clues as play goes on: at most one a week goes to the game master, as something seen or found, with no word on whose it is or whether it means anything. Clues for the innocent two carry their `else`, so that asking about one gets a true, harmless answer. A found clue goes on the Ledger in the player's own words.
- **Accusing**, week 8 on. It takes two witnesses, which means two people with trust 3 who agree to back it. A wrong one costs trust and moves ties.
- **Imogen's file**, weeks 8 to 10. When she hands it over the app sets `fileHandedOver`. From then on her manner is direct and intense.
- **Snowed in, week 9.** Only the common room, bedrooms, bathhouse, laundry and tunnels are open. Dot commands. Energy drops faster and trust rises more easily: +1 may come twice a week per person.
- **The hearing**, `src/js/hearing.js`. The four counts move by app rules, never by the reply's say-so: money from cash and the bar, members from trust of 3 or more and Theo's vote, record from Scrutiny and Imogen's page, proof from clues, Hannah's page and the spring. `endingOf()` decides. The player hears the count in the room, one line at a time.
- **The last party.** Everyone involved in anything is asked again on the night.
- **The ending**, then a last scene for each resident with trust of 3 or more, then **Play another term**, with the old life kept on the shelf.

**Tests, `test/term.test.js`:** with each of the three culprits, play from week 1 to 12 against the stand-in; no message sent before week 11 names the leak as the leak; all four endings can be reached; the term survives saving and loading in the middle of the hearing.

**Done when:** that test passes and the owner has finished a term.

---

## Stage 6. Look, sound, and a live term

**Prompt to paste:** *Do stage 6 of docs/CODE_PLAN.md. Show me one room and one minute of sound before you make the rest, and ask before anything that costs money.*

- **Rooms.** The look was settled in stage 1: light, bright and drawn. Give each place a drawing for the top of its page, in the same flat, cheerful style as the house on the title: common room, bathhouse, Quorum, greenhouse, stacks, funicular and town, tunnels. Drawn as SVG they cost nothing and weigh a few KB. Nothing dark or painterly.
- **The page's own weather.** Let the snow fall, the steam rise and the bunting swing, following the hour. Bring the motion switch back with it, keep everything still for a phone that asks for less motion, and never let anything move behind text.
- **Scene pictures.** A shot names who, what they do, what they wear, the place, the light. An example of the house style: *Maya and the protagonist, in coats over party clothes, share a bench in a tiny cable car at night, laughing, breath clouding, snow on the window, warm lamp overhead.* Everyone dressed, always.
- **Portraits.** Ten are in place. If one is replaced, change the `look` line with it. Then check three people twice on live Venice, with the owner's yes, for faces that hold.
- **Sound.** Stove, snow wind, bar murmur, bathhouse drip, a cable-car bell, a clock for a new slot. Record where each file came from and its licence.
- **Voices.** Listen to the ten together. No two should be mistaken for each other. No replies are read unless `Voice.may()` says so.
- **Size.** Keep the page under 6 MB.
- **Live term.** Rewrite `scripts/live-test.mjs` for the house. Kingtide measured $0.0005 to $0.0007 a reply on its default model, so a term should be around 10 to 25 cents of text, with chat and column on top. Say the figure, get a yes, then play it and report repetition, clues given early, and how often a check stopped a reply.
- **A gentler or shorter term,** if the owner wants one after playing: a setting that keeps the comedy and cuts the leak, or six weeks.

**Done when:** faces stay the same, text reads in every room, and the owner has played a whole term on live Venice.

---

## Stage 7, optional. A direct ElevenLabs key

**Most likely not needed.** Venice already offers an ElevenLabs voice model, `tts-elevenlabs-turbo-v2-5`, on the same key: More → **Voices by**. Try that first. A direct key only adds the owner's own designed voices and ElevenLabs' newer models.

Before writing any code, check these, because none of them has been confirmed:

1. **Does their API accept calls from a web page?** The file version has no server. If it doesn't, stop here.
2. **What does it cost?** Work out the price of a reply and of a term, and get the owner's yes. <https://elevenlabs.io/pricing>
3. **What do their rules allow?** Read <https://elevenlabs.io/use-policy>. Only non-intimate lines would be sent in any case.

Then:

- `src/js/eleven.js`: `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}` with an `xi-api-key` header, giving audio back. Check the current model names in their documentation.
- Add `https://api.elevenlabs.io` to `connect-src`, and nothing else.
- The key has its own field under More, is stored as `goodstanding.eleven`, and follows every rule the Venice key has. **Forget key** removes it. It is never in a save or in the zip.
- `speech()` picks the route. `Voice.may()` stays in front of both.
- Show an estimate before it is turned on, and a running total next to Venice's.

**Tests:** the key never appears in a save, a log or a request to Venice; private and intimate text is never sent; with no key, everything works as before.
