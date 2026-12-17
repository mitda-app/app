/// <reference types="node" />
// Run: node --test src/widgets/android.test.ts
// The Android widgets (modules/mitda-widgets) draw natively, so their few words and colours live in Android resources
// and Kotlin. This keeps them equal to what the app and the iOS widgets use.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { brandPalette, brandSurface } from '../constants/palette.ts';
import { de, en } from '../i18n/widgets.ts';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const res = (path: string) => read(`modules/mitda-widgets/android/src/main/res/${path}`);
const strings = (xml: string) => Object.fromEntries([...xml.matchAll(/<string name="mitda_widget_(\w+)">([^<]*)<\/string>/g)].map((m) => [m[1], m[2]]));
const colors = (xml: string) => Object.fromEntries([...xml.matchAll(/<color name="mitda_widget_(\w+)">([^<]*)<\/color>/g)].map((m) => [m[1], m[2]]));

test('android strings: the starting cards say what the app says, the picker what iOS says', () => {
  const app = JSON.parse(read('app.json')).expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-widgets')[1].widgets as { name: string; displayName: string; description: string }[];
  const names = JSON.parse(read('assets/locales/en.json')).ios['Localizable.strings'] as Record<string, string>;
  const picker = (lang: (s: string) => string) => Object.fromEntries(app.flatMap((w, i) => [[`${['tonight', 'next', 'crew'][i]}_name`, lang(w.displayName)], [`${['tonight', 'next', 'crew'][i]}_description`, lang(w.description)]]));
  const cards = (w: typeof de) => ({ empty_title: w.emptyTitle, plans_title: w.plansTitle, no_crew_title: w.noCrewTitle, sign_in_line: w.signInLine });
  assert.deepEqual(strings(res('values-de/strings.xml')), { ...picker((s) => s), ...cards(de) });
  assert.deepEqual(strings(res('values/strings.xml')), { ...picker((s) => names[s]), ...cards(en) });
});

test('android colours: the poster pair and the deal mark are the theme’s', () => {
  const { ink, flamingo, plum } = brandSurface;
  assert.deepEqual(colors(res('values/colors.xml')), { bg: flamingo, fg: ink, deal: plum });
  assert.deepEqual(colors(res('values-night/colors.xml')), { bg: ink, fg: flamingo });
  const kotlin = read('modules/mitda-widgets/android/src/main/java/expo/modules/mitdawidgets/CardView.kt');
  for (const [name, hex] of [['Flamingo', flamingo], ['Ink', ink], ['White', brandPalette.light.onDeal], ['BubbleDark', brandPalette.dark.accentContainer]]) assert.ok(kotlin.includes(`val ${name} = Color(0xFF${hex.slice(1)})`), name);
  // `widgetPaint.scrim` is ink at 20 % and 88 %; Android writes the alpha first.
  assert.match(res('drawable/mitda_widget_scrim.xml'), new RegExp(`startColor="#33${ink.slice(1)}" android:endColor="#E0${ink.slice(1)}"`));
});

test('android icons: every icon a card can name has its drawable', () => {
  // feed.ts names icons by `glyph('<key>')` and the category marks of `categoryIcons`; the theme maps each to a Material Symbol.
  const theme = read('src/constants/theme.ts');
  const material = (key: string) => theme.match(new RegExp(`^  ${key}: icon\\('[^']+', '([^']+)'\\)`, 'm'))?.[1];
  const keys = [...read('src/widgets/feed.ts').matchAll(/glyph\(([^)]*)\)/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((k) => k[1]));
  const marks = [...read('src/components/media.tsx').matchAll(/: '(cat\w+)'/g)].map((m) => m[1]);
  assert.ok(keys.length > 4 && marks.length > 10);
  // The hem's sign is drawn by the layout itself.
  for (const key of new Set([...keys, ...marks, 'deal'])) {
    const name = material(key);
    assert.ok(name, key);
    assert.doesNotThrow(() => res(`drawable/mitda_ic_${name}.xml`), `${key}: mitda_ic_${name}.xml (scripts/widget-icons.py)`);
  }
});
