// Renders the app's icon, splash, favicon and in-app logo PNGs from docs/design/logo/final (the source of truth).
// Run after the logo changes: node scripts/brand-assets.mjs
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { initWasm, Resvg } from '@resvg/resvg-wasm';

const require = createRequire(import.meta.url);
await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')));

const final = 'docs/design/logo/final';
const src = (name) => readFileSync(`${final}/${name}.svg`, 'utf8');
const inner = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title[\s\S]*?<\/title>/, '');
const FLAMINGO = '#FAC7E1';

function png(svg, out, width) {
  writeFileSync(out, new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng());
  console.log('wrote', out);
}

/** A 512-unit symbol placed at `scale` of a square canvas, optional background and fill override. */
function canvas(symbol, { scale, bg, fill }) {
  const size = 1024;
  const s = (size * scale) / 512;
  const off = (size - 512 * s) / 2;
  let body = inner(symbol);
  if (fill) body = body.replace(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${fill}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}<g transform="translate(${off} ${off}) scale(${s})">${body}</g></svg>`;
}

const img = 'assets/images';
mkdirSync(`${img}/brand`, { recursive: true });

// App icon (the OS rounds the corners) and favicon (small cut, no motion lines).
copyFileSync(`${final}/mitda-icon-1024.png`, `${img}/icon.png`);
png(src('mitda-icon-small'), `${img}/favicon.png`, 48);

// Android adaptive icon: 108dp canvas, only the inner 66dp circle is safe, so the hand sits at ~55 %.
png(canvas(src('mitda-symbol'), { scale: 0.55 }), `${img}/android-icon-foreground.png`, 1024);
png(canvas(src('mitda-symbol'), { scale: 0.55, fill: '#000000' }), `${img}/android-icon-monochrome.png`, 1024);
png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${FLAMINGO}"/></svg>`, `${img}/android-icon-background.png`, 1024);

// Splash: the hand alone; app.json sets the flamingo / ink backgrounds.
png(src('mitda-symbol'), `${img}/splash-icon.png`, 1024);
png(src('mitda-symbol-dark'), `${img}/splash-icon-dark.png`, 1024);

// In-app marks at @1x/@2x/@3x (Metro picks the density). Wordmark at 24pt cap-to-hand height, symbol at 96pt.
for (const [name, file, width] of [
  ['wordmark', 'mitda-wordmark', 89],
  ['wordmark-dark', 'mitda-wordmark-dark', 89],
  ['symbol', 'mitda-symbol', 96],
  ['symbol-dark', 'mitda-symbol-dark', 96],
]) {
  for (const d of [1, 2, 3]) png(src(file), `${img}/brand/${name}${d > 1 ? `@${d}x` : ''}.png`, width * d);
}

// Sign-in button marks, one colour (tinted in the app, src/components/sign-in.tsx), 20pt. The G is Google's own shape.
for (const mark of ['google-g', 'apple']) {
  // The G is four coloured parts; a thin stroke in the same colour closes the seams between them.
  const svg = readFileSync(`scripts/${mark}.svg`, 'utf8').replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#000000" stroke="#000000" stroke-width="0.5"');
  for (const d of [1, 2, 3]) png(svg, `${img}/brand/${mark}${d > 1 ? `@${d}x` : ''}.png`, 20 * d);
}

// iOS Icon Composer bundle: flamingo fill, the hand as the one glass layer.
writeFileSync('assets/expo.icon/Assets/mitda-symbol.svg', src('mitda-symbol'));

// Mail (convex/lib/mail.ts): Gmail and Outlook drop SVG, so the header wordmark is a PNG served from the site.
mkdirSync('public/mail', { recursive: true });
png(src('mitda-wordmark'), 'public/mail/wordmark.png', 360);
// BIMI (docs/tech/MAIL.md): the square icon as SVG Tiny PS, the profile inbox logos must use (no width/height, x/y, role or aria).
writeFileSync(
  'public/bimi.svg',
  src('mitda-icon')
    .replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" version="1.2" baseProfile="tiny-ps" viewBox="0 0 1024 1024">')
    .replace(/<title[^>]*>[\s\S]*?<\/title>/, '<title>mitda</title>')
    .replace(' rx="0"', ''),
);
console.log('wrote public/bimi.svg');
