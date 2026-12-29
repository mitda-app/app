import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url));

/** The characters a font has a glyph for: its `cmap` table in format 4, which holds every icon (all are below U+10000). */
function characters(font) {
  const tables = Array.from({ length: font.readUInt16BE(4) }, (_, i) => 12 + i * 16);
  const cmap = font.readUInt32BE(tables.find((at) => font.toString('latin1', at, at + 4) === 'cmap') + 8);
  const at = Array.from({ length: font.readUInt16BE(cmap + 2) }, (_, i) => cmap + font.readUInt32BE(cmap + 4 + i * 8 + 4)).find((sub) => font.readUInt16BE(sub) === 4);
  const size = font.readUInt16BE(at + 6); // twice the number of segments, so the length of each column in bytes
  const found = new Set();
  for (let i = 0; i < size; i += 2) {
    const end = font.readUInt16BE(at + 14 + i);
    const start = font.readUInt16BE(at + 16 + size + i);
    for (let code = start; code <= end && code !== 0xffff; code++) found.add(code);
  }
  return found;
}

test('every icon of the theme has a glyph in the web fonts', () => {
  const names = [...read('src/constants/theme.ts').toString().matchAll(/\bicon\('[^']+', '([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(names.length > 100, 'the icons are no longer written as icon(\'ios\', \'material\'): scripts/icon-font.py reads them the same way');
  const table = JSON.parse(read('assets/fonts/MaterialSymbols.json'));
  for (const file of ['MaterialSymbols_400Regular.ttf', 'MaterialSymbols_400Regular_Filled.ttf']) {
    const has = characters(read(`assets/fonts/${file}`));
    assert.deepEqual(names.filter((name) => !has.has(table[name])), [], `missing in ${file}. Run: python scripts/icon-font.py`);
  }
});

test('the root layout loads both fonts, or a web build leaves the files out and every icon is blank', () => {
  assert.match(read('src/app/_layout.tsx').toString(), /const fonts = \{[^}]*\.\.\.iconFonts/);
});
