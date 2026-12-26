// Joins src/ into one self-contained page: dist/GoodStanding.html and dist/good-standing-site.zip (same page, for hosting).
// With --mine it makes only dist/GoodStanding-with-my-key.html, the owner's own copy, with the key from .env inside.
// An include line in src/index.html, <!-- include x --> or /* include x */, is replaced by that file.
// An asset line, <!-- asset art/x.webp -->, becomes a data block the page can read by name, and
// url(asset:fonts/x.woff2) in a stylesheet becomes a data address. Both come from src/assets/.
import { readFileSync, writeFileSync, mkdirSync, watch } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src'), dist = path.join(root, 'dist');
const INCLUDE = /^\s*(?:<!--|\/\*) include (\S+) (?:-->|\*\/)$/;
const ASSET = /^\s*<!-- asset (\S+) -->$/;
const TYPES = { '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const read = (file) => readFileSync(path.join(src, file), 'utf8').replace(/\r\n/g, '\n');
const encoded = (file) => readFileSync(path.join(src, 'assets', file)).toString('base64');
const typeOf = (file) => TYPES[path.extname(file)];
const dataBlock = (file) => `<script type="text/plain" id="asset-${path.basename(file, path.extname(file))}" data-type="${typeOf(file)}">${encoded(file)}</script>`;

function page() {
  return read('index.html').split('\n').map((line) => {
    const inc = line.match(INCLUDE), asset = line.match(ASSET);
    return inc ? read(inc[1]).replace(/\n$/, '') : asset ? dataBlock(asset[1]) : line;
  }).join('\n').replace(/url\(asset:([^)]+)\)/g, (all, file) => `url(data:${typeOf(file)};base64,${encoded(file)})`);
}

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
  const html = Buffer.from(page());
  mkdirSync(dist, { recursive: true });
  writeFileSync(path.join(dist, 'GoodStanding.html'), html);
  writeFileSync(path.join(dist, 'good-standing-site.zip'), zip('index.html', html));
  console.log(`Built dist/GoodStanding.html (${html.length} bytes) and dist/good-standing-site.zip`);
}

// Whoever has this file can spend on the key, so it stays out of Git, the zip and any website. --out is for the test.
async function buildMine() {
  const { apiKey } = await import('./venice.mjs'), key = apiKey(), spot = "const OWN_KEY = '';", parts = page().split(spot);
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
  watch(src, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => { try { build(); } catch (e) { console.error(e.message); } }, 100);
  });
  console.log('Watching src/. Reload the page after each build. Ctrl+C stops.');
}
