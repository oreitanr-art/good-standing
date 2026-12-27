// Keeps one copy of the game's page on this device, so that the icon still opens it when the server is away or the phone has no signal.
// That is all it does. The safe, the door and Venice never pass through here.
const KEPT = 'goodstanding.page', WAIT = 3500;

/* whether the server itself says so. What somebody in between answers in its place has no mark. The way to the door is a redirect, and a worker can't look
   into those: it counts as the server's */
const ours = (res) => res.type === 'opaqueredirect' || (res.headers.get('X-Safe') === '1' && res.status < 500);
/* only the game itself is worth keeping: a plain yes for "/", and never the door it sends you to when you are logged out */
async function keep(res) {
  if (res.status !== 200 || res.redirected || res.type !== 'basic' || !ours(res)) return;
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
    if (first && ours(first)) return first;
    return (await kept()) || live;
  })());
});
