// What the tests of the owner's own address share: a server on this machine that can be stopped and started, and the way through its door.
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const SITE = path.join(__dirname, '..', 'dist', 'server'), CODE = '4821 7731';

/* stop and go keep the address and the disk, as when Railway starts it anew. ahead: how far the server's clock is in front of the browsers', because
   it counts everything within a minute as one moment. more: whatever else the server is told, how large its disk is for example */
async function serve(more) {
  const { openServer } = await import('../server/server.mjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-safe-')), t = { dir, site: SITE, said: [], ahead: 0 };
  let server = null, port = 0;
  t.go = async () => { server = openServer({ dir, site: t.site, code: CODE, now: () => Date.now() + t.ahead, say: (x) => t.said.push(x), ...more }); port = await server.start(port); t.at = 'http://localhost:' + port; };
  /* somebody else answers in its place, as Railway does while nothing runs behind the address. Returns what ends that */
  t.between = async () => {
    const s = http.createServer((q, r) => { r.writeHead(404, { 'Content-Type': 'application/json', 'X-Railway-Fallback': 'true' }); r.end('{"status":"error","code":404,"message":"Application not found"}'); });
    await new Promise((ok) => s.listen(port, ok)); return () => new Promise((ok) => { s.close(ok); s.closeAllConnections(); });
  };
  t.stop = () => server.close(); t.clean = () => fs.rmSync(dir, { recursive: true, force: true });
  await t.go(); return t;
}
/* the first visit. Returns the six words */
async function moveIn(g) {
  const p = g.page; await p.waitForSelector('#first:not([hidden])'); const words = (await p.locator('#tag li').allTextContents()).join(' ');
  await p.fill('#code', CODE); await p.click('#written'); await p.waitForSelector('#again:not([hidden])'); await p.fill('#pass2', words); await p.click('#moveIn');
  await inside(g); return words;
}
async function logIn(g, words) { const p = g.page; await p.waitForSelector('#login:not([hidden])'); await p.fill('#pass', words); await p.click('#goBtn'); await inside(g); }
/* in, and done with the first look */
const inside = (g) => g.page.waitForFunction(() => location.pathname === '/' && document.querySelector('#safeTitle') && !document.querySelector('#safeTitle .wait'), null, { timeout: 15000 });
/* waits until the key tag under More says so. It is drawn whether or not the tab is open */
const says = (g, what) => g.page.waitForFunction((re) => new RegExp(re).test((document.querySelector('#safeBox .keytag b') || {}).textContent || ''), what.source, { timeout: 20000 });
/* as if the page had been put away for two minutes and is looked at again */
const look = (g) => g.page.evaluate(() => { const real = Date.now; Date.now = () => real.call(Date) + 120000; document.dispatchEvent(new Event('visibilitychange')); });
/* "Clear browsing data", everything ticked */
async function wipe(g) {
  await g.page.evaluate(async () => {
    localStorage.clear(); for (const k of await caches.keys()) await caches.delete(k); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  });
  await g.ctx.clearCookies(); await g.page.goto('about:blank');
  const cdp = await g.ctx.newCDPSession(g.page); await cdp.send('Storage.clearDataForOrigin', { origin: g.at, storageTypes: 'all' }); await cdp.detach();
}
/* What Chrome has against putting the page on a home screen. Only the full browser can say, with a profile of its own on disk. Null when there is none */
async function installable() {
  const { chromium } = require('playwright'), named = process.env.GOODSTANDING_BROWSER || '', full = [named, chromium.executablePath(), '/opt/pw-browsers/chromium'].find((f) => f.includes('/') && !/headless_shell/.test(f) && fs.existsSync(f));
  if (!full) return null;
  const home = await serve(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-profile-'));
  /* the way out leads nowhere here too, as in stand-in.js */
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: full, args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=localhost;127.0.0.1'] });
  try {
    const page = ctx.pages()[0] || await ctx.newPage(); await page.goto(home.at + '/'); await moveIn({ page }); await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const cdp = await ctx.newCDPSession(page), sheet = await cdp.send('Page.getAppManifest'), against = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors;
    return sheet.errors.map((e) => e.message).concat(sheet.data ? [] : 'no manifest', against.map((e) => e.errorId));
  } finally { await ctx.close(); await home.stop(); home.clean(); fs.rmSync(dir, { recursive: true, force: true }); }
}
module.exports = { serve, moveIn, logIn, inside, says, look, wipe, installable, CODE };
