# Good Standing: the server plan

Written on 26 December 2026. S1 is built and on Railway, with the owner's yes. Everything after it is a proposal, and none of it starts without a yes of its own. The first half is for the owner. The stages after it are for Claude Code, one at a time, like the ones in `CODE_PLAN.md`. The rules in `CLAUDE.md` win over anything here, and the few that would have to change are listed below for the owner to decide.

## In short

**What a server of your own gives you, best first:**

1. **An address instead of a file.** The game opens from an icon on your phone, behind your passphrase. A new build is simply there, with your life still in it. Lives and pictures are backed up, and the same life goes on from phone to computer.
2. **Every maker can be swapped.** Story, checks, pictures and voices each get a list of suppliers in order. If Venice is down, raises a price or drops a model, the next one takes over, with no new build.
3. **The game gets better because you play it.** You tap what was good and what wasn't. A new version of the instructions is tried on moments you kept, and you pick the better reply without knowing which is which.
4. **Voices of your own.** They run on your server, at no price per line, and nobody can take them away.
5. **Pictures that keep the face,** from open models that are yours to run anywhere.

**What it can't do.** The $20 server has no graphics card, so it can't write the story or draw pictures by itself. It sends that work out: to Venice, to another supplier, or to a graphics card rented by the second. "Not dependent on Venice" therefore means *you can change supplier any evening*. It doesn't mean *you never pay one*.

**What I would do next:** the game's stage 2, played at your own address. Every later stage is easier to try on your phone that way.

## What it would cost

Your $20 a month already includes $20 of use, shared by everything in that Railway workspace, Kingtide included.

| Part | My estimate |
| --- | --- |
| One small program, its disk and a bucket for copies (S1 to S3) | $2 to $4 a month, inside the $20. S1 alone about $1, from about 100 MB of memory measured on a computer |
| Voices, awake only around the time they speak (S4) | at most about half a cent a minute of speech, inside the $20 |
| A picture on a rented card (S6) | under 1 cent. The first one after a pause can take up to a minute |
| Trying a new version of the instructions on 20 moments (S3) | 3 to 12 cents |

These are sums from list prices, not measurements. Each stage measures its own part before anything depends on it.

## How it fits together

```
your phone ──► your server on Railway ──► story and checks: Venice, then a second supplier
 (the page)      │  login                 ─► pictures: Venice, or an open model on a rented card
                 │  the supplier lists
                 │  voices
                 │  safe: saves and pictures, sealed on the phone
                 └─ notes: thumbs, prices, seconds. Never story text

the file version ──► Venice, exactly as today. It never needs the server
```

- **One program, one disk, one bucket.** Node without a framework, SQLite on a Railway volume, copies in a Railway bucket. For one player that is enough, and there is little that can break.
- **It lives in this repository,** in `server/`, as its own service in Railway. Kingtide's service, database and keys are never touched. The server knows nothing about either story, so Kingtide could use it later if you like, from its own repository.
- **From S2 on, the page at your address talks only to your server.** That is stricter than today, not looser.

## Rules for the server

1. The game works without it. The file version stays as it is.
2. The checks stay in the page, and the server does them again. Both read the same word lists from the same file.
3. A no is final. When a check says no, or gives no clear answer, the next supplier is not asked. The lists are for a supplier that is down, never for shopping for a yes.
4. Pictures are never explicit. A model without a safe mode is used only behind two checks of our own on the finished picture: everyone is dressed, and everyone looks like a grown adult. No clear answer means it isn't shown.
5. Story text is never written down on the server. It passes through. Notes hold counts, prices, seconds and thumbs.
6. Saves are sealed on the phone before they leave it. The server never gets what opens them, so a stolen copy of its disk is no use to anybody. If you lose the passphrase the backups can't be opened, so write it down.
7. One player, one login. No sign-up, no public page, nothing for a search engine.
8. Its own spending limit per day and per month. At the limit the game pauses and says so.

## Which rules need your yes

| `CLAUDE.md` says now | What would change | From |
| --- | --- | --- |
| One static page | It also lives at a private address, behind your passphrase | S1, agreed |
| The Venice key lives only in your browser and goes only to Venice | It moves to your server's own settings, and your phone holds no key at all. Each key goes only to the supplier it belongs to | S2 |
| The page may talk only to Venice | The page at your address may talk to your server as well. From S2 it talks to nothing but your server | S1, agreed. S2 |
| Safe mode is on in every picture request | An open model has no such switch, so our own check of the finished picture stands in its place, just as strict | S6 |

Everything else stays word for word: adults only, willing, dressed pictures, no voice in private scenes, no life ever lost.

## What I checked, and where

- **Railway's prices:** memory $10 per GB a month, processor $20 per vCPU a month, disk $0.15 per GB, bucket $0.015 per GB with free traffic. [Pricing](https://railway.com/pricing), [plans](https://docs.railway.com/pricing/plans), [buckets](https://docs.railway.com/storage-buckets/billing)
- **Railway's hard limit** on spending takes the whole workspace offline, so Kingtide would go down too. That is why the server needs a limit of its own.
- **Backups:** a disk gets none until a schedule is switched on. That is step 5 in `README.md`. [Backups](https://docs.railway.com/volumes/backups)
- **Sleep:** a service can be set to sleep after 5 to 10 quiet minutes. The first request after that is slow and may have to be sent again. [Sleep](https://docs.railway.com/reference/app-sleeping)
- **No graphics cards** at Railway, and no date for them. [Thread](https://station.railway.com/feedback/gpu-support-56d19c42)
- **Railway's rules say nothing about adult text,** for or against. They forbid "operating proxies or anonymization services", and they say to ask before deploying if you're unsure. So ask: the text is at the end. [Policy](https://railway.com/legal/acceptable-use)
- **Venice's terms don't settle it either.** Clause 10.9(c) has you promise that your content isn't "indecent" or "pornographic", and your content includes the replies you get. Whether that covers private play isn't said. A second supplier is worth having for this reason alone. [Terms](https://venice.ai/legal/tos)
- **OpenRouter,** a possible second supplier, leaves adult text to the terms of each model, so the model has to be chosen with that in mind. [Terms](https://openrouter.ai/terms)
- **Runpod** rents cards by the second and forbids graphic adult content. It is fine for pictures of dressed people, and never gets story text. [Terms](https://www.runpod.io/legal/terms-of-service)
- **Kokoro,** the voice model, is free to use (Apache 2.0) and runs without a graphics card. It has every voice the house uses now, by the same names, and can mix new ones. One published test had it 1.6 times faster than speech on a processor it doesn't name. [Model](https://huggingface.co/hexgrad/Kokoro-82M), [server](https://github.com/remsky/Kokoro-FastAPI)
- **Its download page was taken over by researchers in November 2026.** They changed nothing, but it shows why we pin one version and check its fingerprint. [Report](https://bleepingcomputer.com/news/security/researchers-hijack-hugging-face-account-for-popular-kokoro-ai-model)
- **Open picture models that take reference pictures,** both Apache 2.0: [FLUX.2 klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) needs about 13 GB and four steps, and its makers advise a filter. [Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) is heavier and made for keeping a person's identity, several people included.

**Not checked, because I can't from here:** what already runs in your Railway project, how fast the voices are on Railway's machines, and how well the open picture models hold these ten faces.

---

## The stages

| Stage | What the owner gets | State |
| --- | --- | --- |
| S1 | An address, an icon on the phone, and backups | Built and tested here, build 0.3. On Railway since 27 December 2026 |
| S2 | Suppliers that can be swapped, a spending limit, no key on the phone | |
| S3 | Thumbs, kept moments, and a blind test for every change | |
| S4 | Voices of its own | |
| S5 | A longer memory, and a house that is busy while you read | |
| S6 | Pictures of its own, with faces that hold | |
| Later | A story model of its own | |

They fit between the game's own stages like this: **S1, game 2, S2, S3, game 3 with S5, S4, game 4 and 5, game 6 with S6.**

Every stage ends with `npm test` green, the server's tests included. They run it on this machine, against the stand-in, for free.

### S1. An address and a safe

**Prompt to paste:** *Read CLAUDE.md and docs/SERVER_PLAN.md. I agree to the two changes for S1. Do S1 and nothing beyond it, test it here, then tell me what you need to put it on Railway.*

- **`server/`:** Node's own `http` and `crypto`, SQLite, no framework. It serves the page, a login, `/safe` for lives and pictures, and `/health`.
- **Two builds of the same page.** The file version is unchanged. The one for the server differs only in its policy, which adds `'self'` to `connect-src` and to nothing that loads scripts or pictures from elsewhere.
- **One passphrase, two keys,** both made on the phone with the browser's own `crypto.subtle` (PBKDF2, then HKDF). One logs in, and the server keeps only a hash of it. The other seals (AES-GCM) and never leaves the phone.
- **Login:** an `HttpOnly`, `Secure`, `SameSite=Strict` cookie. Five wrong tries, then a wait that grows.
- **Lives:** each save goes up a few seconds after a turn, sealed. The server keeps the last 20 versions of a life and one a day for 30 days.
- **Two devices:** a save built on an older version never overwrites a newer one. Both stay, as two lives on the shelf.
- **When the server is away** the page still opens from the phone's own copy, plays, and sends the save later.
- **No logs of what is inside a request.** Backups of the disk switched on, and a nightly copy to the bucket.

**Tests, `test/server.test.js`:** what is stored can't be read without the passphrase; a wrong passphrase gets nothing; an older save never replaces a newer one; the game plays on when the server stops halfway; the file version never calls the server.

**Done when:** you begin a life on the phone, go on with it on a computer, clear Chrome's data, log in, and everything is back. (Until S2 the Venice key isn't kept anywhere but in the browser, so that one you paste again.) The tests do exactly this with two browsers and a server on one machine. On Railway and on a real phone it is the owner's to try.

**What came out differently:**

- **Pictures lie on the disk,** in a file of their own. The bucket is optional and holds copies only: the lives every day, the pictures every week.
- **The wants, the limits and the settings come along too,** so a cleared browser asks only for the passphrase, the Venice key and the 18+ tick. A voice never turns itself on that way.
- **The page's own policy got tighter, not only wider.** Beside `connect-src 'self'` it allows its own icon, manifest and offline copy, and it runs one script, recognised by its fingerprint.
- **Of several saves within a minute only the last one counts** among the 20. A reply goes up at once, and again when its picture is done.
- **No settings file for Railway.** It stops reading `railway.json` on 1 January 2027, so the healthcheck and the backups are switched on by hand, once.
- **An open page renews itself** when a new build is there: on the title, or when you come back to it. Never while you type or in a private scene.
- **A forgotten passphrase** has a way out: a new disk, and every device brings its lives back.
- **Two windows count like two devices.** A tab and the app on the home screen can have the same life open. The one behind catches up, and when both went on there are two lives. This is in the file version too, because it could lose moves the same way.
- **Erasing takes a life only as far as this device knew it.** When it was played further somewhere else, it comes back with those moves.
- **After an older copy of the disk is put back,** every device adds what it has that is newer, limits included. No limit is lost that way.
- **A full disk stops the pictures first,** then the moves, and never the login or erasing a life: a little room is kept back for those. The page says which of the two doesn't fit any more.
- **The wait at the door** is for whoever guessed wrong, so a stranger who keeps guessing can't lock you out of a new device. After thousands of wrong tries from many places everybody waits, for a minute at most.

**Still open:**

- On Railway the build, the disk, the healthcheck, the backup schedule and the door have been checked, from outside. The owner has set the passphrase there and plays on a real phone. A second device, and getting a life back from that safe, are still theirs to try.
- Logging out your other devices ends their login, and can't take away what they already hold.
- When a life is erased on one device and goes on in another, that one keeps its story. Pictures it had never shown are gone and can be drawn again.
- Two windows of one browser can write within the same few hundredths of a second. The one that was written over puts its move back at once. Only if it is closed in that very moment is the move gone.

### S2. The switchboard

**Prompt to paste:** *Do S2 of docs/SERVER_PLAN.md and nothing beyond it. I agree to its changes. Ask before the first call that costs money.*

- **`server/suppliers.json`:** for each job (story, check, picture, voice) a list in order, with the model, its price and its limits. Changing the list changes the game, with no new build.
- **The same request format as now,** so the page changes one address and little else.
- **Moving on:** an error, or silence for 20 seconds, and the next supplier writes the reply, once per turn. A small line says who wrote it.
- **The server repeats the checks:** `limits.js` on everything, the picture check before a picture request leaves, safe mode forced on.
- **Keys** in Railway's variables. Never in the page, a log or a reply.
- **Limits** per day and month, and what is left, under More.
- **A second story supplier,** chosen by its terms first, then by a live test of a few cents, with a yes before it.

**Tests:** with the first supplier dead the turn still ends; a check that says no is never asked again elsewhere; a picture request without safe mode never leaves; at the limit nothing more is sent.

**Done when:** Venice is taken off the list for an evening and the game goes on.

### S3. The workshop

**Prompt to paste:** *Do S3 of docs/SERVER_PLAN.md and nothing beyond it. Show me the thumbs and the blind test at phone size.*

- **In the game:** good or not under a reply. For "not": didn't listen, repeats itself, too long, out of character, not funny. And **Keep this moment**, which stores it sealed, for testing.
- **Instructions in pieces,** with versions: how to run the game, the example, the worn-out phrases, the wording of pictures. A version goes live with one tap and back with one.
- **What guards the game isn't in there.** The content rules, the private-scene rules, who is off limits and the checks stay in the code, behind their tests.
- **The test evening:** your kept moments, played with the old version and the new one. It measures what a machine can (format kept, length, repeats, the hour ignored, checks tripped, price, seconds) and shows you ten pairs to choose from, blind.
- **This is how the game improves without waiting for a supplier.** Claude Code reads the numbers and writes the next version, and you decide by reading. Every later stage has to win here before it goes live.

**Done when:** you have picked a better version blind, and it is live without a new build.

### S4. Voices of its own

**Prompt to paste:** *Do S4 of docs/SERVER_PLAN.md. Measure first and show me the numbers before you wire it in.*

- **Measure on Railway first:** seconds to the first word, memory, price per minute.
- **A second small service** with Kokoro, pinned to one version with its fingerprint checked. It sleeps when nobody is listening.
- **Everyone keeps the voice they have.** Then mix one for each of the ten, so that no stranger ever sounds like one of them.
- **`Voice.may()` stays in front,** and the server refuses anything marked private as well.
- **If the first word takes longer than 3 seconds,** Venice reads the first sentence and Kokoro the rest.

**Done when:** an evening is read aloud without one voice call to Venice.

### S5. A longer memory, and a busy house

**Prompt to paste:** *Do S5 of docs/SERVER_PLAN.md together with stage 3 of docs/CODE_PLAN.md.*

- **Memory by meaning.** Today the game master sees the last lines of the record and a summary. A small model on the server finds the three moments that fit what you just did, from week 1 as easily as from yesterday. The page sends the text along, and the server keeps none of it.
- **Work ahead.** The house chat, *Small Hours* and the next picture are made while you read, so you wait less.
- **It has to win the test evening** against the game without it.

**Done when:** in week 9 somebody brings up something small from week 2, and it fits.

### S6. Pictures of its own

**Prompt to paste:** *Do S6 of docs/SERVER_PLAN.md. Price it first, start with Maya only, and show me every picture before it goes in.*

- **A wardrobe for each of the ten:** eight to twelve pictures, in different moods and clothes, all dressed. They are made once from the approved portraits, and each is approved by you. After that they are free forever: when someone walks in, on their card, next to what they say. About 100 pictures at 1 to 4 cents, once.
- **New scenes** from an open model on a rented card, with the wardrobe as reference. Try FLUX.2 klein first, and Qwen-Image-Edit if faces slip.
- **Our own check on every finished picture,** before anyone sees it: dressed, grown up, the right people. The age check may only refuse. It never makes anyone "old enough".
- **Venice stays on the list** as the second supplier.

**Done when:** twenty scenes in a row have the right faces, you approved them, and none came from Venice.

### Later: a story model of its own

Not now, for three reasons. A card that can run a good one costs roughly $0.75 for every hour it is on, against about 2 to 4 cents of text for an hour of play, going by Kingtide's measurements. It wouldn't write better. And Runpod, for one, doesn't allow adult text. S2 already gives you the freedom to leave, and S3 collects the rated replies a model could be trained on. Look at it again when there are 500 of them.

---

## What I need from you

1. **The first visit to your address.** The passphrase is yours alone, so nobody else can do that. `README.md` has it from step 6 on.
2. **This question sent to Railway's support,** before S2:

> I'd like to host a private web app behind a login, for one adult user: myself. It is a text game. AI models from other suppliers write the story, which is fiction about adults and can be sexually explicit in text. There are no explicit images, no real people and no other users. My service would store encrypted save files and pass the game's own requests on to those AI suppliers. Is this allowed under your Acceptable Use Policy, including the line about proxies?

S1 doesn't have to wait for the answer: nothing in the page itself is explicit, and what it stores is sealed. If they say no, S1 stays and S2 moves to a host that says yes. The program is plain Node and runs anywhere.
