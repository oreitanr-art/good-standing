// What the server keeps, in two SQLite files on its disk: safe.db (the login, and lives with their earlier versions) and pictures.db.
// Everything about the game is sealed on the phone before it gets here. This file only ever sees sizes, times, and names like "12" or "mug".
import { DatabaseSync, backup } from 'node:sqlite';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { statfsSync } from 'node:fs';
import path from 'node:path';

const DAY = 864e5, SESSION = 90 * DAY;
/* how many versions of a life stay: the last 20, and the last one of each day for 30 days. Of several within a minute only the last one counts:
   a reply goes up as soon as it is there, and once more when its picture is */
export const KEEP = { last: 20, days: 30 };
/* five wrong tries, then a wait that doubles from half a minute to an hour. All addresses together get a hundred, and one a minute after that */
const FREE = 5, FREE_ALL = 100, STEP = 30e3, MOST = 3600e3, MOST_ALL = 60e3, CROWD = 5000;
/* a picture no kept version of its life mentions any more goes after two days. A life comes up before its pictures, so a new one may look unwanted for a while */
const LOOSE = 2 * DAY;

export function toDrop(versions, now, keep = KEEP) {
  const minutes = new Set(), late = [...versions].sort((a, b) => b.n - a.n), moments = late.filter((v) => { const m = Math.floor(v.at / 60e3); return !minutes.has(m) && minutes.add(m); });
  const stay = new Set(moments.slice(0, keep.last).map((v) => v.n)), days = new Set();
  for (const v of late) {
    const day = Math.floor(v.at / DAY);
    if (now - v.at < keep.days * DAY && !days.has(day)) { days.add(day); stay.add(v.n); }
  }
  return late.filter((v) => !stay.has(v.n)).map((v) => v.n);
}

const hash = (text) => createHash('sha256').update(text).digest();
const same = (a, b) => a.length === b.length && timingSafeEqual(a, b);
const random = () => randomBytes(32).toString('base64url');

/* o.now, o.room and o.disk are for the tests: the clock, how many bytes the safe may hold, and how large the disk is and how much of it is free */
export function openSafe(dir, o = {}) {
  const now = o.now || Date.now, room = o.room || 2 * 1024 ** 3, disk = o.disk || (() => { const d = statfsSync(dir); return { all: d.blocks * d.bsize, free: d.bavail * d.bsize }; });
  const open = (name, tables) => {
    const db = new DatabaseSync(path.join(dir, name));
    db.exec('PRAGMA journal_mode = WAL; PRAGMA journal_size_limit = 4194304; PRAGMA synchronous = FULL; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000;' + tables);
    return db;
  };
  const db = open('safe.db', `
    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) STRICT, WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS sessions (token BLOB PRIMARY KEY, seen INTEGER NOT NULL) STRICT, WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS tries (who BLOB PRIMARY KEY, wrong INTEGER NOT NULL, until INTEGER NOT NULL, at INTEGER NOT NULL) STRICT, WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS versions (life TEXT NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, tag TEXT NOT NULL, label TEXT NOT NULL, names TEXT NOT NULL, body BLOB NOT NULL, PRIMARY KEY (life, n)) STRICT;
    CREATE TABLE IF NOT EXISTS trail (life TEXT NOT NULL, tag TEXT NOT NULL, PRIMARY KEY (life, tag)) STRICT, WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS gone (life TEXT PRIMARY KEY, at INTEGER NOT NULL) STRICT, WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS sheet (one INTEGER PRIMARY KEY CHECK (one = 1), n INTEGER NOT NULL, tag TEXT NOT NULL, body BLOB NOT NULL) STRICT;`);
  const pics = open('pictures.db', `
    CREATE TABLE IF NOT EXISTS pics (life TEXT NOT NULL, name TEXT NOT NULL, tag TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (life, name)) STRICT, WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS by_tag ON pics (tag);
    CREATE TABLE IF NOT EXISTS drawn (tag TEXT PRIMARY KEY, body BLOB NOT NULL) STRICT;`);

  const known = new Map();
  const ask = (sql, from = db) => { const k = (from === db ? '1' : '2') + sql; if (!known.has(k)) known.set(k, from.prepare(sql)); return known.get(k); };
  /* all of it or none of it */
  function whole(work, on = db) { on.exec('BEGIN IMMEDIATE'); try { const out = work(); on.exec('COMMIT'); return out; } catch (e) { try { on.exec('ROLLBACK'); } catch { /* a full disk has seen to that */ } throw e; } }
  const get = (k) => { const r = ask('SELECT v FROM meta WHERE k = ?').get(k); return r ? r.v : ''; };
  const set = (k, v) => ask('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').run(k, String(v));
  if (!get('pepper')) set('pepper', random());

  /* ---------- the one login ---------- */
  const owner = () => (get('check') ? { mark: get('mark'), rounds: Number(get('rounds')) } : null);
  /* the first visit. It can only happen once */
  const claim = (mark, rounds, key) => whole(() => { if (get('check')) return false; set('check', hash('login ' + key).toString('hex')); set('mark', mark); set('rounds', rounds); return true; });
  const knows = (key) => { const kept = get('check'); return !!kept && same(Buffer.from(kept, 'hex'), hash('login ' + key)); };
  function enter() {
    const token = random(); ask('DELETE FROM sessions WHERE seen < ?').run(now() - SESSION);
    ask('INSERT INTO sessions (token, seen) VALUES (?, ?)').run(hash(token), now()); return token;
  }
  /* 'renew' once a day, so that a device in use never has to log in again */
  function session(token) {
    const r = ask('SELECT seen FROM sessions WHERE token = ?').get(hash(token)); if (!r || now() - r.seen > SESSION) return '';
    if (now() - r.seen < DAY) return 'in';
    ask('UPDATE sessions SET seen = ? WHERE token = ?').run(now(), hash(token)); return 'renew';
  }
  const leave = (token) => { ask('DELETE FROM sessions WHERE token = ?').run(hash(token)); };
  const leaveOthers = (token) => Number(ask('DELETE FROM sessions WHERE token <> ?').run(hash(token)).changes);

  /* who is knocking is kept as a fingerprint, never as an address */
  const EVERYONE = Buffer.from('everyone'), caller = (from) => createHmac('sha256', get('pepper')).update(from).digest();
  const tries = (who) => { const r = ask('SELECT wrong, until, at FROM tries WHERE who = ?').get(who); return r && (now() - r.at < DAY || r.until > now()) ? r : { wrong: 0, until: 0 }; };
  /* The wait that everybody shares holds only for those who have been wrong themselves. Otherwise a stranger who goes on guessing would keep the
     owner out of every new device. It holds for all once the guesses come from thousands of addresses, and until there is a passphrase, because the
     code of the first visit is short */
  function waitFor(from) {
    const own = tries(caller(from)), all = tries(EVERYONE), shared = own.wrong || all.wrong > CROWD || !get('check');
    return Math.max(0, own.until - now(), shared ? all.until - now() : 0);
  }
  /* returns how many tries are left before the first wait */
  function missed(from) {
    return whole(() => {
      ask('DELETE FROM tries WHERE at < ? AND until < ?').run(now() - DAY, now());
      const count = (who, free, most) => {
        const wrong = tries(who).wrong + 1, until = wrong < free ? 0 : now() + Math.min(most, STEP * 2 ** Math.min(20, wrong - free));
        ask('INSERT INTO tries (who, wrong, until, at) VALUES (?, ?, ?, ?) ON CONFLICT (who) DO UPDATE SET wrong = excluded.wrong, until = excluded.until, at = excluded.at').run(who, wrong, until, now());
        return Math.max(0, free - wrong);
      };
      count(EVERYONE, FREE_ALL, MOST_ALL); return count(caller(from), FREE, MOST);
    });
  }
  const forgive = (from) => { ask('DELETE FROM tries WHERE who = ?').run(caller(from)); };

  /* ---------- lives ---------- */
  const used = () => [['versions', db], ['sheet', db], ['drawn', pics]].reduce((n, [t, from]) => n + ask('SELECT COALESCE(SUM(LENGTH(body)), 0) AS n FROM ' + t, from).get().n, 0);
  /* Whether that many bytes still fit into one of the two files. The pictures stop first, so that they never crowd out the story.
     The disk can be smaller than the safe may get. An eighth of it stays free, 64 MB at most, and the lives may use half of that: a write needs its
     room twice for a moment, and when nothing fits any more there has to be some left to erase a life with. What was erased leaves its room inside
     the file, and the disk doesn't see that, so it is counted here. A disk that doesn't say how large it is counts as large enough */
  const holes = (from) => ask('PRAGMA freelist_count', from).get().freelist_count * ask('PRAGMA page_size', from).get().page_size;
  function fits(bytes, from) {
    const story = from === db; if (used() + bytes > (story ? room : room * 15 / 16)) return false;
    let d = null; try { d = disk(); } catch { /* it doesn't say */ }
    return !d || !d.all || d.free + holes(from) - 2 * bytes >= Math.min(64 * 1024 ** 2, d.all / 8) / (story ? 2 : 1);
  }
  const headOf = (life) => ask('SELECT n, tag FROM versions WHERE life = ? ORDER BY n DESC LIMIT 1').get(life);
  const isGone = (life) => !!ask('SELECT 1 FROM gone WHERE life = ?').get(life);
  const changed = () => set('changed', now());
  function list() {
    const names = {}; ask('SELECT life, name, tag FROM pics', pics).all().forEach((p) => { (names[p.life] ||= {})[p.name] = p.tag; });
    const sheet = ask('SELECT n, tag FROM sheet').get();
    return {
      mark: get('mark'), used: used(), room,
      lives: ask('SELECT life AS id, n, at, tag, LENGTH(body) AS size FROM versions v WHERE n = (SELECT MAX(n) FROM versions w WHERE w.life = v.life) ORDER BY at DESC').all().map((l) => ({ ...l, pics: names[l.id] || {} })),
      gone: ask('SELECT life FROM gone').all().map((g) => g.life), sheet: sheet ? { ...sheet } : { n: 0, tag: '' }
    };
  }
  const versions = (life) => ask('SELECT n, at, label, LENGTH(body) AS size FROM versions WHERE life = ? ORDER BY n DESC').all(life).map((v) => ({ ...v }));
  const life = (id, n) => (n ? ask('SELECT n, tag, body FROM versions WHERE life = ? AND n = ?').get(id, n) : ask('SELECT n, tag, body FROM versions WHERE life = ? ORDER BY n DESC LIMIT 1').get(id));
  /* Every version has a tag its device made up. A save says by that tag which version it was built on, or '' for a new life. When that isn't the
     newest one any more, nothing is written, and the device is told so. A number wouldn't do: after a copy has been put back, the same number can
     stand for something else. The tag also lets an upload whose answer got lost come again without counting twice. The trail keeps every tag a life
     has had here, long after the version itself has gone, so that a device can ask whether the one it holds came before this one */
  function putLife(id, base, tag, label, names, body) {
    const out = whole(() => {
      if (isGone(id)) return { gone: true };
      const head = headOf(id), n = head ? head.n : 0;
      if (head && head.tag === tag) return { n };
      if (base !== (head ? head.tag : '')) return { behind: true, n };
      if (!fits(body.length, db)) return { full: true };
      ask('INSERT INTO versions (life, n, at, tag, label, names, body) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, n + 1, now(), tag, label, names.join(), body);
      ask('INSERT OR IGNORE INTO trail (life, tag) VALUES (?, ?)').run(id, tag);
      toDrop(ask('SELECT n, at FROM versions WHERE life = ?').all(id), now()).forEach((old) => ask('DELETE FROM versions WHERE life = ? AND n = ?').run(id, old));
      changed(); return { n: n + 1, stored: true };
    });
    if (out.stored) dropLoose(id);
    return out;
  }
  function dropLoose(id) {
    const wanted = new Set(ask('SELECT names FROM versions WHERE life = ?').all(id).flatMap((v) => v.names.split(',')));
    const loose = ask('SELECT name FROM pics WHERE life = ? AND at < ?', pics).all(id, now() - LOOSE).filter((p) => !wanted.has(p.name));
    if (!loose.length) return;
    whole(() => loose.forEach((p) => ask('DELETE FROM pics WHERE life = ? AND name = ?', pics).run(id, p.name)), pics); sweep();
  }
  const came = (id, tag) => !!ask('SELECT 1 FROM trail WHERE life = ? AND tag = ?').get(id, tag);
  /* for good: every version and every picture. What stays is the bare id, so that the owner's other devices let go of it too. base: the version that
     was meant. When another device has played on since, nothing is erased.
     What goes is written over, and that takes as much room again until it is done. On a full disk there is none, so it goes piece by piece, the
     newest version last. If the server stops halfway, the life is still there, and the device asks again */
  function erase(id, base) {
    const head = headOf(id); if (head && head.tag !== base) return { behind: true, n: head.n };
    if (head) ask('SELECT n FROM versions WHERE life = ? AND n < ? ORDER BY n').all(id, head.n).forEach((v) => ask('DELETE FROM versions WHERE life = ? AND n = ?').run(id, v.n));
    whole(() => {
      for (const table of ['versions', 'trail']) ask('DELETE FROM ' + table + ' WHERE life = ?').run(id);
      ask('INSERT OR REPLACE INTO gone (life, at) VALUES (?, ?)').run(id, now()); changed();
    });
    ask('DELETE FROM pics WHERE life = ?', pics).run(id); sweep(); return {};
  }

  /* ---------- pictures ---------- */
  /* a picture is kept once, under its own tag, however many lives show it. Lives that split off from each other share theirs that way */
  const pic = (id, name) => ask('SELECT p.tag, d.body FROM pics p JOIN drawn d ON d.tag = p.tag WHERE p.life = ? AND p.name = ?', pics).get(id, name);
  /* those no life shows any more, one after another, see erase(). What was cut short is done the next time */
  const sweep = () => { ask('SELECT tag FROM drawn WHERE NOT EXISTS (SELECT 1 FROM pics WHERE pics.tag = drawn.tag)', pics).all().forEach((d) => ask('DELETE FROM drawn WHERE tag = ?', pics).run(d.tag)); };
  /* without a body: one that is here already, for another life. `new` asks for the picture itself */
  function putPic(id, name, tag, body) {
    if (isGone(id)) return { gone: true };
    if (!headOf(id)) return { unknown: true };
    const had = !!ask('SELECT 1 FROM drawn WHERE tag = ?', pics).get(tag); if (!had && !body) return { new: true };
    if (!had && !fits(body.length, pics)) return { full: true };
    whole(() => {
      if (!had) ask('INSERT INTO drawn (tag, body) VALUES (?, ?)', pics).run(tag, body);
      ask('INSERT INTO pics (life, name, tag, at) VALUES (?, ?, ?, ?) ON CONFLICT (life, name) DO UPDATE SET tag = excluded.tag, at = excluded.at', pics).run(id, name, tag, now());
    }, pics);
    sweep(); set('drawn', now()); return {};
  }

  /* ---------- the player's own sheet: wants, limits and settings, sealed as well ---------- */
  const sheet = () => ask('SELECT n, tag, body FROM sheet').get();
  const putSheet = (base, tag, body) => whole(() => {
    const head = sheet(), n = head ? head.n : 0;
    if (head && head.tag === tag) return { n };
    if (base !== (head ? head.tag : '')) return { behind: true, n };
    ask('INSERT OR REPLACE INTO sheet (one, n, tag, body) VALUES (1, ?, ?, ?)').run(n + 1, tag, body); changed(); return { n: n + 1 };
  });

  return {
    owner, claim, knows, enter, session, leave, leaveOthers, waitFor, missed, forgive,
    list, versions, life, came, putLife, erase, pic, putPic, sheet, putSheet,
    note: get, keep: set,
    /* a copy of one of the files, taken while the server goes on working */
    copy: (which, file) => backup(which === 'pictures' ? pics : db, file),
    close: () => { known.clear(); db.close(); pics.close(); }
  };
}
