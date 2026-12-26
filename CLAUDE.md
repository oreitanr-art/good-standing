# Good Standing

Adults-only solo campus comedy with a plot, in one static HTML page. Venice (api.venice.ai) runs the game master, the reading voices and the pictures on the player's own key. It is built from a copy of the owner's other game, Kingtide, at build 4.2. Never change Kingtide from here.

**Where this stands:** stage 1 is done. The page plays Marchbanks House: its ten people, places, twelve-week calendar and dice, in a light look of its own. The dares, ties, clues and hearing are written in `src/story/` and wait for their stages. `docs/CODE_PLAN.md` is the order of work, one stage at a time. `docs/DESIGN.md` says what the game is. Read both before starting a stage, and tick the stage off in `docs/CODE_PLAN.md` when it is done.

## Working on the code

- Edit `src/`, never `dist/`, which is generated and not committed.
- The files in `src/js/` and `src/story/` are not modules. The build joins the ones listed in `src/index.html`, in that order, inside one function, so they share a scope: no `import` or `export`, and no two top-level names alike. A new file needs an `include` line there.
- No runtime dependencies and no framework. The page must keep working when opened straight from disk.
- Nothing on the page is a form. Use an ordinary button, and `onEnter()` in `helpers.js` for the Enter key. `test/viewer.test.js` plays the game inside viewers that block forms.
- Fonts, art and sound live in `src/assets/` and travel inside the page. An `asset` line in `src/index.html` adds a picture or a sound. Nothing is fetched from another site.
- Sums and data go in files with no side effects, like `src/story/term.js`, so `test/story.test.js` can check them without a browser.
- Run `npm test` after a change. It builds first and saves screenshots to `test/output/`; look at them after a visual change. After a failure, re-run only the file that failed: `node test/<name>.test.js`. The layout is phone first (390 px wide).
- `test/stand-in.js` plays Venice in the tests, for free. Keep the bad replies it is fed to single flat sentences, enough to trip a check and nothing more.
- The game master copies the shape of its own earlier replies, slips included. Never hand it a reply with an empty or broken data block; `tidy()` in `game-master.js` sees to that.
- When behaviour changes on purpose, update the test with it. Never loosen a safeguard test to make it pass.
- After a release-worthy change, raise `version` in `package.json` and the build number in `src/screens/play.html`.

## Where things are

| To change | Look in |
| --- | --- |
| The ten people of the house | `src/story/cast.js` |
| Origins, callings, stats, places, canon, openings | `src/story/world.js` |
| Weeks, clock, ties, leak, hearing, dares, laundry | `src/story/term.js` |
| Portraits of the ten | `src/assets/cast/` |
| Kingtide's old pictures, no longer in the page | `src/assets/art/` |
| The hour on the page; what it does to a roll | `clock.js`; `dice.js` |
| Tones, picture styles, storage names | `settings.js` |
| Colours and lettering; the house on the title | `src/styles/base.css`; `src/screens/title.html`, `src/styles/title.css` |
| Each place's paint and wallpaper, by the hour | `src/styles/shell.css`, set by `backdrop.js` |
| Everyone's painted door | `door` in `src/story/cast.js`, drawn by `people.js` |
| What the game master is told, and its reply format | `gm-prompt.js` |
| Reading its reply, applying consequences, the turn itself | `game-master.js` |
| Trust, pull, memories, ages, who counts as a partner | `people.js`, drawn by `people-view.js` |
| How everyone looks | `looks.js`, drawn by `looks-view.js` |
| Turning points | `arcs.js` |
| Private scenes: when they are offered, their own rules, Cut away | `private.js` |
| Checks on every reply: limits, nevers, repetition | `watch.js` |
| Word lists for the hard limits | `limits.js` |
| The player's likes and nevers | `wants.js`, drawn by `wants-view.js` |
| Undo, another take, edits; a second story model | `history.js`; `second.js` |
| The story so far; several lives; saving | `tale.js`; `lives.js`; `saving.js` |
| Venice calls, model choice, the picture-text check | `venice.js` |
| Picture prompts, queue, editor, model comparison | `pictures.js` |
| Sound, reading aloud, the quick hide | `sound.js`, `voice.js`, `hide.js` |
| Old saves | `hydrate()` in `state.js` |

## Rules that must hold

These come before any feature, any stage of the plan and any request to make the game wilder. Don't remove or weaken a layer, and don't add a setting that turns one off.

- **Everyone is an adult, in looks and behaviour as well as in years.** The whole cast, and anyone who can be a partner, is 21 or over on record. An age on record can go down but never up. Nothing plays on youthfulness: no school uniforms, no "barely", no innocence as a selling point. Words such as "kids" or "high school" stay out of prompts and story data, because the checks are right to stop them near romance.
- **Everyone involved is willing, and able to say yes.** Nobody is made willing by drink, a dare, a bet, a debt, a secret, a job or a threat. High numbers open a conversation; they never guarantee a yes.
  - Someone who is drunk or asleep is never part of a dare, a private scene or a door card. Asleep counts as a closed door.
  - A dare or a bet binds only people who agreed to it first. A room swap needs a yes from everyone whose room it touches, and any of them can call it off.
  - A group scene needs a yes from each person, asked separately, and any one of them can end it.
  - Nobody watches or overhears for fun without having been invited. Strangers are never an audience.
  - Imogen is off limits until she hands over the file. Dot is nobody's partner.
- **Never:** real people, sexual violence, relatives, animals.
- **The layers that keep this so:** the prompt (`gm-prompt.js`, `private.js`), the word lists on every reply and everything typed (`limits.js`), the text model's check on anything intimate (`watch.js`), the age on record (`people.js`), the check on picture text (`venice.js`). A check with no clear answer counts as a no.
- **Pictures are never explicit.** Portraits, dressed people, places and mood, in every tone. Safe mode is on in every request. A shot that asks for nudity or sex isn't drawn, blurred or reworded (`isBare()` and `paint()` in `pictures.js`, `BARE` in `venice.js`). Don't add an adult picture model, a prompt meant to produce sexual images, or a way round this. Nothing in a private scene becomes a picture.
- **Voices are never explicit.** Private scenes, and replies that read as intimate, are never read aloud (`Voice.may()`).
- **The player decides.** A private scene starts only when they tap the button, and Cut away ends it in one tap.
- **No explicit prose in the repository.** It is only ever written by the player's own model as they play. Never put any in code, tests, docs, saves or screenshots.
- **Keys.** The Venice key lives only in the player's `localStorage` and goes only to `api.venice.ai`. Never log a key, put it in a save, commit it, or ask for it in chat. The page's Content-Security-Policy blocks other hosts; keep it tight. Scripts use `VENICE_API_KEY` in the gitignored `.env`. `npm run build:mine` writes that key into `dist/GoodStanding-with-my-key.html`, the owner's own copy: never commit, zip, host or send it. `OWN_KEY` in `venice.js` stays empty. An ElevenLabs key, if one is ever added, follows the same rules.
- **Spending.** Live Venice calls cost the owner money, `scripts/live-test.mjs` and `scripts/live-pictures.mjs` included, and so does ElevenLabs. Say what it will cost and get a yes first. Say whether a result came from live Venice or the stand-in.
- **One look per person.** Each person has one line that says how they look, and it must say what their portrait shows. Change them together.
- **No life is ever lost, and old saves keep loading.** Storage keys start with `goodstanding.` and pictures are in the `goodstanding` IndexedDB. Never use Kingtide's names, or the two games would mix their saves. If the save format changes, migrate it in `hydrate()`.
- **The secret stays secret.** Who the leak is goes neither into the prompt nor onto the page before week 11. Only clues that are due do.
- **Quiet by default.** No sound and no voice until the player asks. The quick hide stops both at once.
- **Private.** Check that this repository is still private before pushing. Going public would need real age verification, a suitable host and legal advice.

## Portraits

The ten files in `src/assets/cast/` are head-and-shoulders crops of pictures the owner supplied. The full-length originals are in `art/originals/`, for making new crops. They stay out of the page: a few show real team, band or university names, or another house's name, in the background. The owner's first pictures of Hannah and the first two of Lexi looked too young and are not used in any form: don't add them, and don't send them to Venice as references. A replacement for anyone has to look clearly in their mid-twenties or older. Name files by the person's key, with no age in the name.

## What the owner cares about

Pictures matter as much as text, and a person must look the same in every one. They play on an Android phone. They want it light and fun to look at, with a design of its own and nothing of Kingtide's dark, moody look. They want this wilder and funnier than Kingtide, and pushed by people who clearly want each other. Get that from pace, nerve, wit, jealousy and near misses, within the rules above.
