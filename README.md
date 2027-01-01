# Good Standing

An adults-only campus comedy with a real plot, for one player. You have twelve weeks to save a condemned student house, find out who is selling it out, and work out who you want to be with when it ends. An AI game master tells the story, and the page rolls the dice, keeps the score and makes the pictures.

It is one web page. Open it as a file, or put it at an address of your own, where it opens from an icon on your phone and your lives are kept in a safe. Story, voices and pictures run on [Venice](https://venice.ai) with your own API key. It is built from a copy of Kingtide and keeps its saves apart from Kingtide's.

**Stage 2 of 6 is built and waits for you to play it.** You can move into Marchbanks House: ten people, twelve places, a calendar of twelve weeks, dice, the Dare Jar, private scenes, pictures and voices. The house chat, the big events, the leak and the hearing come in the stages after it. The first step of the server is done as well: the address and the safe.

## Build it with Claude Code

1. Open <https://claude.ai/code> and choose this repository. Or clone it, then run `npm install`, `npx playwright install chromium` and `claude` in its folder. It needs Node 22.16 or newer.
2. Paste the prompt of the next stage from `docs/CODE_PLAN.md`. Once you have played week 1, next is stage 3:

   > Do stage 3 of docs/CODE_PLAN.md and nothing beyond it. Show me the house chat and the People page at phone size.

3. Play what it made on your phone before you ask for the next stage.

`CLAUDE.md` holds the project's rules, and Claude Code reads it by itself.

## Play

1. Run `npm run build`, then open `dist/GoodStanding.html` in Chrome.
2. Paste a Venice API key, press **Save key**, tick 18+ and start a new life.

The key, the saves and the pictures stay in that browser. Never put a key in this repository or in a chat. On a phone, open the file from the Files app with Chrome, not in another app's preview.

For your own copy with the key already inside, copy `.env.example` to `.env`, put the key in it and run `npm run build:mine`. Anyone who has that file can spend on your key.

## Put it at your own address

The same game, behind a passphrase only you know. Your lives, their pictures, your wants and your settings go with you from phone to computer, and outlive both. They are sealed in your browser before they leave it, so nobody can read them on the server. The Venice key stays in the browser.

It costs about a dollar a month, out of the $20 your Railway plan already includes. That is a sum from Railway's prices and a measurement on a computer: about 100 MB of memory, with eight lives and 200 pictures in the safe.

**In [Railway](https://railway.com/dashboard), once.** This has been done, on 27 December 2026, in the project `proud-nourishment`. The steps are here in case it ever has to be done again, and are easiest on a computer.

1. **New Project**, **GitHub Repo**, `good-standing`, **Deploy Now**. A project of its own keeps it apart from Kingtide. If the repository isn't in the list, give Railway's app access to it on GitHub. If Railway suggests a variable called `VENICE_API_KEY`, leave it out: the server has no use for it.
2. Right-click the empty canvas, add a **Volume**, pick the new service and type `/data` as its mount path. This is the disk your safe is on.
3. Click the service, open **Settings**, and press **Generate Domain** under **Networking**, **Public Networking**. That is your address. If it asks for a port, keep the one it suggests. In the same settings, make `/health` the healthcheck path.
4. Railway collects changes until you confirm them. Press **Deploy** at the top of the canvas.
5. In the service's **Backups** tab, switch on **Daily** and **Weekly**. Railway makes no backups until you do.
6. Open the newest deployment and read its log. It says *Nobody has set a passphrase yet* and gives you a code.

**On your phone, in Chrome:**

7. Open the address, type the code, and write down the six words it gives you. On paper. Nobody can look them up for you.
8. Paste your Venice key, tick 18+ and start a life.
9. Tap Chrome's three dots, then **Add to Home screen**.

On any other device, open the address, type the six words and paste the key.

**Good to know**

- **A life from the file version** comes along with **Download save** there and **Load a save file** at the address. Its pictures stay behind.
- **While your server is away,** the game still opens and you play on. Your moves go up later. With no connection at all it opens too, but the story comes from Venice and has to wait.
- **The same life played on two devices at once,** or in two windows of one browser, becomes two lives. Nothing is overwritten.
- **Erasing a life** erases it everywhere. Only when you had played further on another device, and this one didn't know it yet, does the life come back, with those moves.
- **A lost phone:** log in somewhere else, open More, and press **Log out my other devices**. It gets nothing new after that, but it keeps what it already had.
- **If the safe is ever full,** at 2 GB or when the disk is, the page says so. New pictures are the first to stay in the browser, and your moves still go up. Delete a life you're done with to make room.
- **An earlier moment** of a life opens under More, **Earlier moments of this life**.
- **A new version** is there by itself after every change on the branch Railway follows. That is `main`, unless you pick another in the service's settings.
- **If you lose the six words,** nobody can open the safe any more, but every device still has its own lives. Delete the volume, add a new one as in step 2, deploy, and go on from step 6. Each device brings its lives back when you log in on it.
- **If the disk is lost,** or you want last week back: **Backups**, **Restore**, **Deploy**. Lives that are further along on your phone go up again by themselves, and so do limits you have set since.

**A second copy, outside that disk (optional).** Press **Create** on the canvas and add a **Bucket**. In the service's **Variables** tab, open the **RAW Editor**, add these lines and deploy. `Bucket` is what the bucket is called in your project.

```
BUCKET=${{Bucket.BUCKET}}
ENDPOINT=${{Bucket.ENDPOINT}}
REGION=${{Bucket.REGION}}
ACCESS_KEY_ID=${{Bucket.ACCESS_KEY_ID}}
SECRET_ACCESS_KEY=${{Bucket.SECRET_ACCESS_KEY}}
```

The lives are then copied there every day and the pictures every week, still sealed. To put a copy back, add `SAFE_RESTORE=safe-2026-12-26.db` with the day you want, deploy, and take the line out again.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Writes `dist/GoodStanding.html`, `dist/good-standing-site.zip`, `dist/server/` for the address, and `index.html` in the root for GitHub Pages |
| `npm run build:mine` | Writes `dist/GoodStanding-with-my-key.html`, your own copy |
| `npm run dev` | Builds again after every change in `src/` |
| `npm start` | Opens the game with its server on this computer, at <http://localhost:3000>. Build first |
| `npm test` | Builds, then plays the game in a browser against a stand-in for Venice. Free, needs no key |
| `node --test test/story.test.js` | Checks the people, places and calendar in under a second |
| `node --test test/server.test.js` | Checks the server, its login and its safe in three seconds, without a browser |
| `npm run venice:check` | One tiny paid call, to confirm the key in `.env` works |

The tests use Playwright's own Chromium, or the one in a Claude Code cloud container. To use another, set `GOODSTANDING_BROWSER` to a channel such as `chrome`, or to a path. Installed Chrome 159 fails some checks in `viewer.test.js` that Chromium passes.

`scripts/live-test.mjs` and `scripts/live-pictures.mjs` are Kingtide's paid tests on live Venice. Don't run them: they still play its city, which is no longer in the page, so they would spend money and fail. Stage 6 rewrites them.

## What is where

| Path | Contents |
| --- | --- |
| `CLAUDE.md` | The project's rules |
| `docs/DESIGN.md` | The game: people, weeks, systems, consent |
| `docs/CODE_PLAN.md` | How to build it, stage by stage |
| `docs/SERVER_PLAN.md` | The plan for the server, step by step. S1 is built, the rest is a proposal |
| `src/story/` | The cast, world and calendar |
| `src/assets/cast/` | Ten portraits |
| `art/originals/` | The ten full-length pictures they are cut from. Not in the page |
| `src/js/`, `src/screens/`, `src/styles/` | The engine, the screens and their styles |
| `server/` | The server for your own address: the page, one login, the safe, the daily copy |
| `Dockerfile` | How Railway builds it |
| `test/` | The game played in a browser, the stand-in for Venice, and the checks of the story data and the server |

## What changed from Kingtide

- Its own name, storage and picture database.
- Its own people, places, calendar, stats and dice, and a light look of its own.
- No adult picture route. Safe mode is on for every picture, and a shot that asks for nudity or sex isn't drawn.
- Private scenes, and replies that read as intimate, are never read aloud.
- An address of its own, with a login and a safe for the lives. The file works without it, as before.
- Which browser the tests use.
