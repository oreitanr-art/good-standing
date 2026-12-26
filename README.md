# Good Standing

An adults-only campus comedy with a real plot, for one player. You have twelve weeks to save a condemned student house, find out who is selling it out, and work out who you want to be with when it ends. An AI game master tells the story, and the page rolls the dice, keeps the score and makes the pictures.

It is one web page with no server. Story, voices and pictures run on [Venice](https://venice.ai) with your own API key. It is built from a copy of Kingtide and keeps its saves apart from Kingtide's.

**Stage 1 of 6 is done.** You can move into Marchbanks House: ten people, twelve places, a calendar of twelve weeks, dice, private scenes, pictures and voices. The dares, the house chat, the big events, the leak and the hearing come in the stages after it.

## Build it with Claude Code

1. Open <https://claude.ai/code> and choose this repository. Or clone it, then run `npm install`, `npx playwright install chromium` and `claude` in its folder.
2. Paste the prompt of the next stage from `docs/CODE_PLAN.md`. Next is stage 2:

   > Do stage 2 of docs/CODE_PLAN.md and nothing beyond it. The aim is that one evening in the house is fun. Show me screenshots and tell me what to try.

3. Play what it made on your phone before you ask for the next stage.

`CLAUDE.md` holds the project's rules, and Claude Code reads it by itself.

## Play

1. Run `npm run build`, then open `dist/GoodStanding.html` in Chrome.
2. Paste a Venice API key, press **Save key**, tick 18+ and start a new life.

The key, the saves and the pictures stay in that browser. Never put a key in this repository or in a chat. On a phone, open the file from the Files app with Chrome, not in another app's preview.

For your own copy with the key already inside, copy `.env.example` to `.env`, put the key in it and run `npm run build:mine`. Anyone who has that file can spend on your key.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Writes `dist/GoodStanding.html` and `dist/good-standing-site.zip` |
| `npm run build:mine` | Writes `dist/GoodStanding-with-my-key.html`, your own copy |
| `npm run dev` | Builds again after every change in `src/` |
| `npm test` | Builds, then plays the game in a browser against a stand-in for Venice. Free, needs no key |
| `node --test test/story.test.js` | Checks the people, places and calendar in under a second |
| `npm run venice:check` | One tiny paid call, to confirm the key in `.env` works |

The tests use Playwright's own Chromium, or the one in a Claude Code cloud container. To use another, set `GOODSTANDING_BROWSER` to a channel such as `chrome`, or to a path. Installed Chrome 159 fails some checks in `viewer.test.js` that Chromium passes.

`scripts/live-test.mjs` and `scripts/live-pictures.mjs` are Kingtide's paid tests on live Venice. Don't run them: they still play its city, which is no longer in the page, so they would spend money and fail. Stage 6 rewrites them.

## What is where

| Path | Contents |
| --- | --- |
| `CLAUDE.md` | The project's rules |
| `docs/DESIGN.md` | The game: people, weeks, systems, consent |
| `docs/CODE_PLAN.md` | How to build it, stage by stage |
| `docs/SERVER_PLAN.md` | A proposal for a server of your own, on Railway. Not started |
| `src/story/` | The cast, world and calendar |
| `src/assets/cast/` | Ten portraits |
| `art/originals/` | The ten full-length pictures they are cut from. Not in the page |
| `src/js/`, `src/screens/`, `src/styles/` | The engine, the screens and their styles |
| `test/` | Browser tests, the stand-in for Venice, and `story.test.js` |

## What changed from Kingtide

- Its own name, storage and picture database.
- Its own people, places, calendar, stats and dice, and a light look of its own.
- No adult picture route. Safe mode is on for every picture, and a shot that asks for nudity or sex isn't drawn.
- Private scenes, and replies that read as intimate, are never read aloud.
- Which browser the tests use.
