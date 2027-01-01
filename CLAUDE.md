# Good Standing

Adults-only solo campus comedy with a plot, in one static HTML page. The page is a file, and it can also live at the owner's own address, where a small server keeps it behind a passphrase and keeps the lives in a safe. Venice (api.venice.ai) runs the game master, the reading voices and the pictures on the player's own key. It is built from a copy of the owner's other game, Kingtide, at build 4.2. Never change Kingtide from here.

**Where this stands:** stage 1 is done, and stage 2 is built: week 1, with the Dare Jar, the week's event, late nights and drink. It waits for the owner to play week 1. The page plays Marchbanks House: its ten people, places, twelve-week calendar and dice, in a light look of its own. The ties, clues and hearing are written in `src/story/` and wait for their stages. `docs/CODE_PLAN.md` is the order of work, one stage at a time. `docs/DESIGN.md` says what the game is. Read both before starting a stage, and tick the stage off in `docs/CODE_PLAN.md` when it is done.

Step S1 of `docs/SERVER_PLAN.md` is built as well: the address and the safe. The owner agreed to it and to its two rule changes on 26 December 2026. It has been on Railway since 27 December 2026, as the service `good-standing` in the owner's project `proud-nourishment`, set up as in `README.md`. That service follows `main`, so every merge into `main` goes to the owner's address by itself. Every later step needs a yes of its own.

## Working on the code

- Edit `src/`, never `dist/`, which is generated and not committed. Never edit `index.html` in the root either: the build writes it, the same page as `dist/GoodStanding.html`, because GitHub Pages shows that one. Commit it with the change that made it.
- The build reads the page's script before it writes anything, and stops on a slip or on a name given twice. `test/build.test.js` holds it to that.
- The files in `src/js/` and `src/story/` are not modules. The build joins the ones listed in `src/index.html`, in that order, inside one function, so they share a scope: no `import` or `export`, and no two top-level names alike. A new file needs an `include` line there.
- No runtime dependencies and no framework. The page must keep working when opened straight from disk.
- Nothing on the page is a form. Use an ordinary button, and `onEnter()` in `helpers.js` for the Enter key. `test/viewer.test.js` plays the game inside viewers that block forms.
- The build writes the page twice: `dist/GoodStanding.html`, and `dist/server/` for the address. A line in `src/index.html` that ends in `, at the address` goes only into the second.
- Fonts, art and sound live in `src/assets/` and travel inside the page. An `asset` line in `src/index.html` adds a picture or a sound. Nothing is fetched from another site.
- Sums and data go in files with no side effects, like `src/story/term.js`, so `test/story.test.js` can check them without a browser.
- Run `npm test` after a change. It builds first and saves screenshots to `test/output/`; look at them after a visual change. After a failure, re-run only the file that failed: `node test/<name>.test.js`. The layout is phone first (390 px wide).
- `test/stand-in.js` plays Venice in the tests, for free. In a cloud session the real Venice can be within reach on the owner's key, so a call that slips past the stand-in costs money. Every browser script therefore starts its browser as `stand-in.js` does, with the way out blocked. Keep the bad replies it is fed to single flat sentences, enough to trip a check and nothing more.
- The game master copies the shape of its own earlier replies, slips included. Never hand it a reply with an empty or broken data block; `tidy()` in `game-master.js` sees to that.
- When behaviour changes on purpose, update the test with it. Never loosen a safeguard test to make it pass.
- After a release-worthy change, raise `version` in `package.json` and the build number in `src/screens/play.html`.

## The server

`server/` is plain Node with no packages, and needs 22.16 for its SQLite. `npm run build`, then `npm start`, opens it at <http://localhost:3000>. Railway builds it from the `Dockerfile`, which has to copy whatever the build and the server read. `test/server.test.js` checks it alone. `test/safe*.test.js` play on it, with `test/address.js`.

- **The game works without it.** The file knows nothing of a server, and the page at the address plays on when the server is away. Neither ever waits for it in a private scene: Cut away and the quick hide work at once.
- **Sealed on the phone.** Lives, pictures, wants and settings are sealed before they leave the browser. The passphrase and what opens the safe never reach the server. The Venice key, the 18+ tick and what was spent never go there at all, sealed or not.
- **Nothing is overwritten.** A version replaces only the one it was built on. When two have moved on, both stay, as two lives. That goes for two devices and for two windows of one browser, so `save()` looks first whether another window was there. An erase takes a life only as far as this device knew it.
- **Its log is silent about people:** never who asked, for what, or what was in it.
- **One player, one login.** No sign-up, no public page, nothing for a search engine.
- **When a save changes without anybody playing,** because of a time or a counter for example, leave that field out in `gist()` in `lives.js`. What arrives by itself after a move, as a picture does, goes into `playedIn()` there. Otherwise the same life looks as if it had been played on two devices.
- **`hands` in a save counts the moves of every window.** It tells which version of a life goes on from which (`ahead()` in `lives.js`), so it only ever goes up, on Undo as well. Leave it out wherever two saves are compared as stories.
- **A life says it has a picture only once `Pics.put()` is done.** The page can be closed at any moment, and then it would show a frame with nothing in it.
- **Railway belongs to the owner.** Kingtide's service, disk and keys there are never touched, and nothing is put there without a yes. A merge into `main` counts as putting it there.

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
| What the game master is told, how long a reply is, and its format | `gm-prompt.js` |
| Reading its reply, applying consequences, the turn itself | `game-master.js` |
| Trust, pull, memories, ages, who counts as a partner | `people.js`, drawn by `people-view.js` |
| How everyone looks | `looks.js`, drawn by `looks-view.js` |
| Turning points | `arcs.js` |
| The Dare Jar: what can be drawn, whose yes it needs, what passing costs and what a dare pays | `jar.js`, drawn by `jar-view.js`. The dares and the chores are in `src/story/term.js` |
| The week's event | `week.js`, `WEEKS` in `src/story/term.js`. `src/story/events.js` waits for stage 4 and isn't in the page |
| Private scenes: when they are offered, their own rules, Cut away | `private.js` |
| Checks on every reply: limits, nevers, repetition | `watch.js` |
| Word lists for the hard limits | `limits.js` |
| The player's likes and nevers | `wants.js`, drawn by `wants-view.js` |
| Undo, another take, edits; a second story model | `history.js`; `second.js` |
| What goes into the safe and when, and what happens when two devices differ | `safe.js`, shown by `safe-view.js` and `src/styles/safe.css`. Only in the page at the address |
| The server: pages and login; the safe on its disk; the daily copy | `server/server.mjs`; `server/safe.mjs`; `server/bucket.mjs` |
| The front door, the copy for offline, the icons | `server/site/`; `scripts/icons.mjs` draws the icons |
| The story so far; several lives, and one life in two windows; saving | `tale.js`; `lives.js`; `saving.js` |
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
- **Keys.** The Venice key lives only in the player's `localStorage` and goes only to `api.venice.ai`. Never log a key, put it in a save or in the safe, commit it, or ask for it in chat. The Content-Security-Policy lets the file talk to Venice alone, and the page at the address to Venice and its own server. Keep both tight. Scripts use `VENICE_API_KEY` in the gitignored `.env`. `npm run build:mine` writes that key into `dist/GoodStanding-with-my-key.html`, the owner's own copy: never commit, zip, host or send it. `OWN_KEY` in `venice.js` stays empty. An ElevenLabs key, if one is ever added, follows the same rules.
- **Spending.** Live Venice calls cost the owner money, `scripts/live-test.mjs` and `scripts/live-pictures.mjs` included, and so does ElevenLabs. Say what it will cost and get a yes first. Say whether a result came from live Venice or the stand-in.
- **One look per person.** Each person has one line that says how they look, and it must say what their portrait shows. Change them together.
- **No life is ever lost, and old saves keep loading.** Storage keys start with `goodstanding.` and pictures are in the `goodstanding` IndexedDB. Never use Kingtide's names, or the two games would mix their saves. If the save format changes, migrate it in `hydrate()`.
- **The secret stays secret.** Who the leak is goes neither into the prompt nor onto the page before week 11. Only clues that are due do.
- **Quiet by default.** No sound and no voice until the player asks. The quick hide stops both at once.
- **Private.** The address is for the owner alone, behind the passphrase. Check that this repository is still private before pushing. Going public would need real age verification, a suitable host and legal advice.

## Portraits

The ten files in `src/assets/cast/` are head-and-shoulders crops of pictures the owner supplied. The full-length originals are in `art/originals/`, for making new crops. They stay out of the page: a few show real team, band or university names, or another house's name, in the background. The owner's first pictures of Hannah and the first two of Lexi looked too young and are not used in any form: don't add them, and don't send them to Venice as references. A replacement for anyone has to look clearly in their mid-twenties or older. Name files by the person's key, with no age in the name.

## What the owner cares about

Pictures matter as much as text, and a person must look the same in every one. They play on an Android phone. They want it light and fun to look at, with a design of its own and nothing of Kingtide's dark, moody look. They want this wilder and funnier than Kingtide, and pushed by people who clearly want each other. Get that from pace, nerve, wit, jealousy and near misses, within the rules above. The storytelling has to be short and punchy: a reply that can be read whole on the phone, without scrolling (`LENGTHS` in `gm-prompt.js`).
