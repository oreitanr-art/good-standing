// Joins src/ into one self-contained page: dist/GoodStanding.html and dist/good-standing-site.zip (same page, for hosting). The same page is
// written to index.html in the root as well, because GitHub Pages shows that one. Never edit any of them by hand.
// A page whose script can't start is never written: see works().
// The same page once more for the owner's own address goes to dist/server/, with the door and what belongs to it from server/site/.
// With --mine it makes only dist/GoodStanding-with-my-key.html, the owner's own copy, with the key from .env inside.
// An include line in src/index.html, <!-- include x --> or /* include x */, is replaced by that file. One that ends in ", at the address"
// is only for the page at the owner's address, and leaves no trace in the file.
// An asset line, <!-- asset art/x.webp -->, becomes a data block the page can read by name, and
// url(asset:fonts/x.woff2) in a stylesheet becomes a data address. Both come from src/assets/.
import { copyFileSync, readFileSync, writeFileSync, mkdirSync, watch } from 'node:fs';
import { createHash } from 'node:crypto';
import { crc32, deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Script } from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src'), dist = path.join(root, 'dist');
const INCLUDE = /^\s*(?:<!--|\/\*) include ([^\s,]+)(, at the address)? (?:-->|\*\/)$/;
const ASSET = /^\s*<!-- asset (\S+) -->$/;
const TYPES = { '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const read = (file) => readFileSync(path.join(file.startsWith('server/') ? root : src, file), 'utf8').replace(/\r\n/g, '\n');
const encoded = (file) => readFileSync(path.join(src, 'assets', file)).toString('base64');
const typeOf = (file) => TYPES[path.extname(file)];
const dataBlock = (file) => `<script type="text/plain" id="asset-${path.basename(file, path.extname(file))}" data-type="${typeOf(file)}">${encoded(file)}</script>`;

function page(from = 'index.html', address = false) {
  return read(from).split('\n').flatMap((line) => {
    const inc = line.match(INCLUDE), asset = line.match(ASSET);
    if (inc && inc[2] && !address) return [];
    return [inc ? read(inc[1]).replace(/\n$/, '') : asset ? dataBlock(asset[1]) : line];
  }).join('\n').replace(/url\(asset:([^)]+)\)/g, (all, file) => `url(data:${typeOf(file)};base64,${encoded(file)})`);
}
/* Reads the page's script without running it, and stops the build when it couldn't start: a slip in the writing, or one name given twice. All the
   files share one scope, so the second `const DARES` anywhere takes the whole game down. The line is looked up in the joined page */
function works(html, name) {
  const at = html.indexOf('<script>\n'); if (at < 0) return html;
  const code = html.slice(at + 8, html.indexOf('</script>', at)), first = html.slice(0, at + 8).split('\n').length - 1;
  try { new Script(code, { filename: name, lineOffset: first }); } catch (e) { throw new Error(name + ' would not start. ' + e.message + '\n' + String(e.stack).split('\n').slice(0, 2).join('\n')); }
  return html;
}
/* tells one build of the page from another, so that an open one can see that there is a newer one */
const stamped = (html) => swap(html, '<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="page" content="' + createHash('sha256').update(html).digest('base64url').slice(0, 12) + '">');
/* exactly one place, or the build stops: a policy that quietly stays as it was would be worse */
function swap(html, was, now) { const parts = html.split(was); if (parts.length !== 2) throw new Error('Expected exactly once: ' + was); return parts.join(now); }
/* The policy at the owner's address. The page may talk to that address as well as to Venice, and show the icon, the manifest and the offline
   worker that come from it. Its one script is named by its fingerprint, so that no other script on the page would ever run */
function served(html, policy) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1], print = "'sha256-" + createHash('sha256').update(script).digest('base64') + "'";
  return policy.reduce((h, [was, now]) => swap(h, was, now), swap(html, "script-src 'unsafe-inline'", 'script-src ' + print));
}
const AT_ADDRESS = [["img-src blob: data:", "img-src 'self' blob: data:"], ["connect-src https://api.venice.ai;", "connect-src 'self' https://api.venice.ai; manifest-src 'self'; worker-src 'self';"]];
const BESIDE = ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png'];

// A zip holding one file, so that no zip program is needed.
function zip(name, data) {
  const file = Buffer.from(name), packed = deflateRawSync(data, { level: 9 });
  const common = Buffer.alloc(26);
  common.writeUInt16LE(20, 0); common.writeUInt16LE(8, 4);
  common.writeUInt16LE(0x21, 8); // 1980-01-01, so the same source always gives the same zip
  common.writeUInt32LE(crc32(data), 10); common.writeUInt32LE(packed.length, 14); common.writeUInt32LE(data.length, 18);
  common.writeUInt16LE(file.length, 22);
  const local = Buffer.concat([Buffer.from('PK\x03\x04'), common, file, packed]);
  const central = Buffer.concat([Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), common, Buffer.alloc(14), file]);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length, 12); end.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, end]);
}

function build() {
  const html = Buffer.from(works(page(), 'GoodStanding.html')), ours = works(page('index.html', true), 'server/index.html'), door = works(page('server/site/door.html', true), 'server/door.html');
  mkdirSync(dist, { recursive: true });
  writeFileSync(path.join(dist, 'GoodStanding.html'), html); writeFileSync(path.join(root, 'index.html'), html);
  writeFileSync(path.join(dist, 'good-standing-site.zip'), zip('index.html', html));
  const site = path.join(dist, 'server'); mkdirSync(site, { recursive: true });
  writeFileSync(path.join(site, 'index.html'), served(stamped(ours), AT_ADDRESS));
  writeFileSync(path.join(site, 'door.html'), served(door, []));
  BESIDE.forEach((f) => copyFileSync(path.join(root, 'server', 'site', f), path.join(site, f)));
  console.log(`Built dist/GoodStanding.html (${html.length} bytes), dist/good-standing-site.zip, dist/server/ and index.html`);
}

// Whoever has this file can spend on the key, so it stays out of Git, the zip and any website. --out is for the test.
async function buildMine() {
  const { apiKey } = await import('./venice.mjs'), key = apiKey(), spot = "const OWN_KEY = '';", parts = works(page(), 'GoodStanding.html').split(spot);
  if (!/^[\w-]{12,200}$/.test(key)) throw new Error('No usable key. Put your Venice key in .env as VENICE_API_KEY, then run this again.');
  if (parts.length !== 2) throw new Error('venice.js should hold this line exactly once: ' + spot);
  const at = process.argv.indexOf('--out'), file = at < 0 ? path.join(dist, 'GoodStanding-with-my-key.html') : path.resolve(process.argv[at + 1]);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, parts.join(`const OWN_KEY = '${key}';`), { mode: 0o600 });
  console.log(`Built ${path.relative(root, file)}. It has your key in it: don't share it, commit it or put it online.`);
}

if (process.argv.includes('--mine')) await buildMine().catch((e) => { console.error(e.message); process.exitCode = 1; });
else build();
if (process.argv.includes('--watch')) {
  let timer;
  for (const dir of [src, path.join(root, 'server', 'site')]) watch(dir, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => { try { build(); } catch (e) { console.error(e.message); } }, 100);
  });
  console.log('Watching src/ and server/site/. Reload the page after each build. Ctrl+C stops.');
}
