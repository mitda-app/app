// Renders the app's icon, splash, favicon and in-app logo PNGs from docs/design/logo/final (the source of truth).
// Run after the logo changes: node scripts/brand-assets.mjs
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Buffer } from 'node:buffer';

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
png(src('mitda-icon'), `${final}/mitda-icon-1024.png`, 1024);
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

// The same marks as SVG, for the web (src/components/brand-mark.tsx), and the Google G in its own colours.
for (const [name, file] of [
  ['wordmark', 'mitda-wordmark'],
  ['wordmark-dark', 'mitda-wordmark-dark'],
  ['symbol', 'mitda-symbol'],
  ['symbol-dark', 'mitda-symbol-dark'],
]) {
  writeFileSync(`${img}/brand/${name}.svg`, src(file));
  console.log('wrote', `${img}/brand/${name}.svg`);
}
// The logos to download on /press (src/screens/site/press.web.tsx): the source as it is, and large as PNG.
mkdirSync('public/press-kit', { recursive: true });
for (const [name, width] of [['mitda-wordmark', 2400], ['mitda-wordmark-dark', 2400], ['mitda-symbol', 1600], ['mitda-icon', 1024]]) {
  writeFileSync(`public/press-kit/${name}.svg`, src(name));
  png(src(name), `public/press-kit/${name}.png`, width);
}
// One colour for print and foreign grounds, the hand in the same colour; and what only the rules on /press show
// (src/screens/site/brand-guide.web.tsx): the hand alone as a measure, and two logos as nobody should make them.
const recolour = (svg, fill) => svg.replace(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${fill}"`);
for (const [name, fill] of [['black', '#000000'], ['white', '#FFFFFF']]) {
  const svg = recolour(src('mitda-wordmark'), fill);
  writeFileSync(`public/press-kit/mitda-wordmark-${name}.svg`, svg);
  png(svg, `public/press-kit/mitda-wordmark-${name}.png`, 2400);
}
mkdirSync(`${img}/brand/guide`, { recursive: true });
const hand = new Resvg(src('mitda-symbol')).getBBox();
writeFileSync(`${img}/brand/guide/hand.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${hand.x} ${hand.y} ${hand.width} ${hand.height}" width="${hand.width}" height="${hand.height}">${recolour(inner(src('mitda-symbol')), FLAMINGO)}</svg>`);
writeFileSync(`${img}/brand/guide/no-hand.svg`, src('mitda-wordmark').replace(/<path[^>]*fill="#004AFD"[^>]*\/>/g, ''));
writeFileSync(`${img}/brand/guide/recoloured.svg`, src('mitda-wordmark').replace(/#2A0A1E/g, '#1F8F5F').replace(/#004AFD/g, '#E8591C'));
copyFileSync('scripts/brand-icons/google-g.svg', `${img}/brand/google-g-colour.svg`);
console.log('wrote', `${img}/brand/google-g-colour.svg`);

// Chemnitz at the foot of Einstellungen (src/screens/account/sign-off.tsx), from docs/design/art. Dark: the flamingo
// back row turns the dark accent container, the plum and the chimney's category colours stay.
const skyline = readFileSync('docs/design/art/chemnitz-skyline.svg', 'utf8');
for (const [name, svg] of [
  ['chemnitz', skyline],
  ['chemnitz-dark', skyline.replace(/fill="#FAC7E1"/g, 'fill="#3A1430"')],
]) {
  for (const d of [1, 2, 3]) png(svg, `${img}/brand/${name}${d > 1 ? `@${d}x` : ''}.png`, 360 * d);
  writeFileSync(`${img}/brand/${name}.svg`, svg);
  console.log('wrote', `${img}/brand/${name}.svg`);
}

// The animated wordmark (src/components/waving-wordmark.tsx): each letter as a layer the size of the whole wordmark,
// one colour (tinted in the app), so a layer needs no placing. The i is its stem; the hand is the wave's own sheet.
for (const [, id, d] of src('mitda-letters').matchAll(/<path id="(\w)"[^>]*? d="([^"]+)"/g)) {
  const box = src('mitda-letters').match(/viewBox="([^"]+)"/)[1];
  png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><path fill="#000000" d="${d}"/></svg>`, `${img}/brand/letter-${id}.png`, 1200);
}

// Android notification icon (app.json expo-notifications): the hand in white on transparent, ~90 % of a 96 px canvas.
png(canvas(src('mitda-symbol'), { scale: 0.9, fill: '#FFFFFF' }), `${img}/notification-icon.png`, 96);

// Sign-in button marks, one colour (tinted in the app, src/components/sign-in.tsx), 20pt. The G is Google's own shape.
for (const mark of ['google-g', 'apple']) {
  // The G is four coloured parts; a thin stroke in the same colour closes the seams between them.
  const svg = readFileSync(`scripts/brand-icons/${mark}.svg`, 'utf8').replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#000000" stroke="#000000" stroke-width="0.5"');
  for (const d of [1, 2, 3]) png(svg, `${img}/brand/${mark}${d > 1 ? `@${d}x` : ''}.png`, 20 * d);
}

// iOS Icon Composer bundle: flamingo fill, the hand as the one glass layer.
writeFileSync('assets/expo.icon/Assets/mitda-symbol.svg', src('mitda-symbol'));
writeFileSync('assets/expo.icon/Assets/mitda-symbol-dark.svg', src('mitda-symbol-dark'));

// Android app shortcuts (src/utils/quick-actions.ts): adaptive icons, a brand-blue Material Symbol on a light circle
// (Google's shortcut icon guideline). Glyphs are Material Symbols Rounded, kept in scripts/shortcut-icons.
mkdirSync(`${img}/shortcuts`, { recursive: true });
for (const [name, glyph] of [['surprise', 'casino'], ['plans', 'waving_hand'], ['search', 'search']]) {
  const path = readFileSync(`scripts/shortcut-icons/${glyph}.svg`, 'utf8').match(/<path d="([^"]+)"/)[1];
  const s = (1024 * 0.4) / 960;
  const off = (1024 - 960 * s) / 2;
  png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><g transform="translate(${off} ${off + 960 * s}) scale(${s})"><path fill="#004AFD" d="${path}"/></g></svg>`, `${img}/shortcuts/${name}.png`, 432);
}

// Mail (convex/lib/mail.ts): Gmail and Outlook drop SVG, so the header wordmark is a PNG served from the site.
mkdirSync('public/mail', { recursive: true });
png(src('mitda-wordmark'), 'public/mail/wordmark.png', 360); // mails sent before 1.94.2 still load it
// On a rounded tile of the poster's flamingo: unseen on the poster, readable where a client's dark mode recolours it.
const [, ww, wh] = src('mitda-wordmark').match(/viewBox="0 0 (\d+) (\d+)"/);
const wordH = (88 * wh) / ww;
png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 40"><rect width="104" height="40" rx="12" fill="${FLAMINGO}"/><svg x="8" y="${(40 - wordH) / 2}" width="88" height="${wordH}" viewBox="0 0 ${ww} ${wh}">${inner(src('mitda-wordmark'))}</svg></svg>`, 'public/mail/wordmark-tile.png', 312);
// The poster's pictures (`ART` in lib/mail.ts), 112 px at 2x: the app's illustrations, each on one square.
const illustration = (file) => `data:image/png;base64,${readFileSync(`${img}/illustrations/${file}.png`).toString('base64')}`;
const art = {
  clock: illustration('clock'), bottle: illustration('message-bottle'), shop: illustration('brick-shop'),
  blob: illustration('cheering-blob'), friend: illustration('mushroom-buddy'), map: illustration('treasure-map'),
};
for (const [name, href] of Object.entries(art))
  png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112"><image x="4" y="4" width="104" height="104" preserveAspectRatio="xMaxYMid meet" href="${href}"/></svg>`, `public/mail/art-${name}.png`, 224);
// The mails' fonts (public/mail/*.woff) are Latin subsets of the @expo-google-fonts files, made once with fonttools:
//   pyftsubset <file>.ttf --flavor=woff --unicodes=U+20-7E,U+A0-FF,U+1E9E,U+2013-201E,U+2026,U+203A,U+20AC --output-file=<name>.woff

// Platform logos (convex/lib/socials.ts): black for the app, which tints them (SocialLogo). Outlines from Simple Icons
// (CC0), one path on 24×24. Our own two (convex/lib/profiles.ts) also in the mails' muted grey, as a mail cannot tint.
for (const mark of ['instagram', 'tiktok', 'facebook', 'youtube', 'whatsapp', 'spotify', 'soundcloud', 'x', 'threads', 'telegram', 'linkedin', 'twitch', 'bandcamp', 'mixcloud', 'applemusic', 'pinterest', 'snapchat', 'bluesky', 'discord']) {
  const svg = readFileSync(`scripts/brand-icons/${mark}.svg`, 'utf8');
  for (const d of [1, 2, 3]) png(svg, `${img}/brand/${mark}${d > 1 ? `@${d}x` : ''}.png`, 24 * d);
  if (mark === 'instagram' || mark === 'tiktok') png(svg.replace('<path ', '<path fill="#6E5A66" '), `public/mail/${mark}.png`, 72);
}
// BIMI (docs/tech/MAIL.md): the square icon as SVG Tiny PS, the profile inbox logos must use (no width/height, x/y, role or aria).
writeFileSync(
  'public/bimi.svg',
  src('mitda-icon')
    .replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" version="1.2" baseProfile="tiny-ps" viewBox="0 0 1024 1024">')
    .replace(/<title[^>]*>[\s\S]*?<\/title>/, '<title>mitda</title>')
    .replace(' rx="0"', ''),
);
console.log('wrote public/bimi.svg');

// Link preview cards (convex/card.tsx): the convex bundle can't read docs/, so the light wordmark goes in as a data URI.
writeFileSync(
  'convex/lib/wordmark.generated.ts',
  `// Generated by scripts/brand-assets.mjs from ${final}/mitda-wordmark.svg. Do not edit.\nexport const WORDMARK = 'data:image/svg+xml;base64,${Buffer.from(src('mitda-wordmark')).toString('base64')}';\nexport const WORDMARK_RATIO = ${src('mitda-wordmark').match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).join(' / ')};\n`,
);
console.log('wrote convex/lib/wordmark.generated.ts');

// Web head (src/app/+html.tsx): SVG favicon, a 32 px PNG for older browsers, and the iOS home-screen icon (iOS rounds it).
writeFileSync('public/favicon.svg', src('mitda-icon-small'));
png(src('mitda-icon-small'), 'public/favicon-32x32.png', 32);
png(src('mitda-icon'), 'public/apple-touch-icon.png', 180);
