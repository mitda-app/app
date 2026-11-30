/// <reference types="node" />
// Run: node --test src/constants/palette.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { brandPalette, canvas, pairings, paletteFor, posterPalette } from './palette.ts';

type Rgba = [number, number, number, number];
const parse = (color: string): Rgba => {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as Rgba;
  const rgba = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(color);
  assert.ok(rgba, `not a colour: ${color}`);
  return rgba.slice(1).map(Number) as Rgba;
};
const over = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];
const luminance = (c: Rgba) => {
  const [r, g, b] = c.slice(0, 3).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (fg: string, bg: string) => {
  const ground = parse(bg);
  const [a, b] = [luminance(over(parse(fg), ground)), luminance(ground)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

/** `brand.accent` → its value; `categoryColors.*.soft` → every family's. */
const resolve = (name: string, scheme: 'light' | 'dark'): string[] => {
  let nodes: unknown[] = [paletteFor(scheme)];
  const keys = name.split('.');
  keys.forEach((key, i) => {
    const last = i === keys.length - 1;
    // `categoryColors.*` is the families (objects); a trailing `*` is every colour of the map.
    nodes = nodes.flatMap((n) => (key === '*' ? Object.values(n as object).filter((v) => last || typeof v === 'object') : [(n as Record<string, unknown>)[key]]));
  });
  for (const n of nodes) assert.equal(typeof n, 'string', `${name} is not a colour`);
  return nodes as string[];
};

/**
 * Colours below 4.5:1 that are known and accepted. A new low pair fails the test: fix the colour or ask the owner,
 * then list it here with the reason.
 */
const accepted: Record<string, string> = {
  // Apple's system red on our canvas, 2.9 to 3.8:1. An error is never colour alone: it comes with words (`StatusLine`).
  'light page colors.destructive': 'system red',
  'light raised colors.destructive': 'system red',
  'dark raised colors.destructive': 'system red',
  // Links in dark mode, 4.3:1. A lighter blue would fail white text on the filled button.
  'dark page brand.accent': 'dark accent',
  // Quiet white on plum, 4.2:1: the live-screen mock on the public site, never the only copy of a fact.
  'light deal brandSurface.onDealMuted': 'site mock',
  'dark deal brandSurface.onDealMuted': 'site mock',
};

test('every allowed text colour reaches 4.5:1 on its surfaces, light and dark', () => {
  const low: string[] = [];
  for (const scheme of ['light', 'dark'] as const) {
    for (const [group, rule] of Object.entries(pairings)) {
      if ('unmeasured' in rule) continue;
      for (const surface of rule.surfaces.flatMap((s) => resolve(s, scheme))) {
        for (const name of rule.text) {
          if (accepted[`${scheme} ${group} ${name}`]) continue;
          for (const fg of resolve(name, scheme)) {
            const ratio = contrast(fg, surface);
            if (ratio < 4.5) low.push(`${scheme} ${group}: ${name} ${fg} on ${surface} = ${ratio.toFixed(2)}`);
          }
        }
      }
    }
  }
  assert.deepEqual(low, []);
});

test('the banned pairs really are bad', () => {
  assert.ok(contrast(brandPalette.light.accent, '#FAC7E1') < 4.5, 'blue on flamingo');
  assert.ok(contrast(brandPalette.light.deal, brandPalette.light.accent) < 1.5, 'plum on blue');
});

test('global.css carries the same values as the palette', () => {
  const css = readFileSync(new URL('../global.css', import.meta.url), 'utf8').toLowerCase();
  // Light: the top-level `:root` blocks. Dark: the ones inside a media query, which only repeat what differs.
  const blocks = (re: RegExp) => [...css.matchAll(re)].map((m) => m[1]).join('\n');
  const [light, dark] = [blocks(/^:root \{([^}]*)\}/gm), blocks(/^ {2}:root \{([^}]*)\}/gm)];
  const kebab = (key: string) => key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  const check = (part: string, prefix: string, values: Record<string, string>, scheme: string) => {
    for (const [key, value] of Object.entries(values)) {
      const found = new RegExp(`--${prefix}${kebab(key)}: ([^;]+);`).exec(part)?.[1];
      if (found === undefined && scheme === 'dark') continue;
      assert.equal(found, value.toLowerCase(), `--${prefix}${kebab(key)} (${scheme})`);
    }
  };
  check(light, '', canvas.light, 'light');
  check(dark, '', canvas.dark, 'dark');
  check(light, 'brand-', brandPalette.light, 'light');
  check(dark, 'brand-', brandPalette.dark, 'dark');
  check(light, 'poster-', posterPalette.light, 'light');
  check(dark, 'poster-', posterPalette.dark, 'dark');
});
