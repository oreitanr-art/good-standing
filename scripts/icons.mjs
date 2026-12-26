// Draws the home-screen icons from server/site/icon.svg. Only needed after changing the drawing; the PNG files are kept in the repository,
// because the machine that builds the server has no browser.
//   node scripts/icons.mjs
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'server', 'site'), svg = readFileSync(path.join(dir, 'icon.svg'), 'utf8');
const shell = '/opt/pw-browsers/chromium_headless_shell', browser = await chromium.launch(!existsSync(chromium.executablePath()) && existsSync(shell) ? { executablePath: shell } : {});
/* round corners for the ordinary ones. Android cuts the third into a shape of its own, so there the door stands further back and the wall goes to the edge */
const back = svg.replace('<g id="door">', '<g id="door" transform="translate(56 82) scale(.78)">');
for (const [name, size, picture, round] of [['icon-192', 192, svg, '22%'], ['icon-512', 512, svg, '22%'], ['icon-mask', 512, back, '0']]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px;border-radius:${round}}</style>${picture}`);
  writeFileSync(path.join(dir, name + '.png'), await page.screenshot({ omitBackground: true })); await page.close();
}
await browser.close(); console.log('Drew icon-192.png, icon-512.png and icon-mask.png in server/site/.');
