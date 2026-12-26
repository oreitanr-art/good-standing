# Good Standing

An adults-only campus comedy with a real plot, for one player. You have twelve weeks to save a condemned student house, find out who is selling it out, and work out who you want to be with when it ends. An AI game master tells the story, and the page rolls the dice, keeps the score and makes the pictures.

It is one web page with no server. Story, voices and pictures run on [Venice](https://venice.ai) with your own API key. It is built from a copy of Kingtide and keeps its saves apart from Kingtide's.

**This is a starter, not the finished game.** The page runs, but it still plays Kingtide's city. The new cast, places and calendar are written and tested, ready to be wired in.

## Build it with Claude Code

1. Open <https://claude.ai/code> and choose this repository. Or clone it, then run `npm install`, `npx playwright install chromium` and `claude` in its folder.
2. Paste this:

   > Read CLAUDE.md, docs/DESIGN.md and docs/CODE_PLAN.md. Then do stage 1 of the code plan and nothing beyond it. Run the tests, show me screenshots at phone size, and tell me what to try.

3. Play what it made on your phone before you ask for the next stage. Each stage in the plan has its own prompt to paste.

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
| `node --test test/story.test.js` | Checks the new people, places and calendar in under a second |
| `npm run venice:check` | One tiny paid call, to confirm the key in `.env` works |

The tests use Playwright's own Chromium, or the one in a Claude Code cloud container. To use another, set `GOODSTANDING_BROWSER` to a channel such as `chrome`, or to a path. Installed Chrome 159 fails some checks in `viewer.test.js` that Chromium passes.

`scripts/live-test.mjs` and `scripts/live-pictures.mjs` are Kingtide's paid tests on live Venice. They still use its city and need rewriting before they are any use here (stage 6).

## What is where

| Path | Contents |
| --- | --- |
| `CLAUDE.md` | The project's rules |
| `docs/DESIGN.md` | The game: people, weeks, systems, consent |
| `docs/CODE_PLAN.md` | How to build it, stage by stage |
| `src/story/` | The new cast, world and calendar, not in the page yet |
| `src/assets/cast/` | Ten portraits |
| `src/js/`, `src/screens/`, `src/styles/` | The engine, the screens and their styles |
| `test/` | Browser tests, the stand-in for Venice, and `story.test.js` |

## What changed from Kingtide

- Its own name, storage and picture database.
- No adult picture route. Safe mode is on for every picture, and a shot that asks for nudity or sex isn't drawn.
- Private scenes, and replies that read as intimate, are never read aloud.
- The title, and which browser the tests use.
