// Keeps one copy of the game's page on this device, so that the icon still opens it when the server is away or the phone has no signal.
// That is all it does. The safe, the door and Venice never pass through here.
const KEPT = 'goodstanding.page', WAIT = 3500;

/* only the game itself is worth keeping: a plain yes for "/", and never the door it sends you to when you are logged out */
async function keep(res) {
  if (res.status !== 200 || res.redirected || res.type !== 'basic') return;
  const box = await caches.open(KEPT); await box.put('/', res);
}
const kept = async () => (await caches.open(KEPT)).match('/');

self.addEventListener('install', () => self.skipWaiting());
/* the page that brought this here was loaded without it, so the first copy is fetched now */
self.addEventListener('activate', (e) => e.waitUntil((async () => { await self.clients.claim(); try { await keep(await fetch('/', { credentials: 'same-origin' })); } catch (err) { /* next time */ } })()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname !== '/') return;
  const live = fetch(e.request).then((res) => { if (res.status === 200) e.waitUntil(keep(res.clone())); return res; });
  e.waitUntil(live.catch(() => { /* answered below */ }));
  e.respondWith((async () => {
    const late = new Promise((ok) => setTimeout(ok, WAIT));
    const first = await Promise.race([live.catch(() => null), late]);
    /* a server that is starting, or somebody in front of it who can't find it, says so with a number from 500 up */
    if (first && first.status < 500) return first;
    return (await kept()) || live;
  })());
});
