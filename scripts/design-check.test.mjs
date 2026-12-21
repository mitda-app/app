// Run: node --no-warnings --test scripts/design-check.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cards, check } from './design-check.mjs';

const rules = (source, file = 'src/screens/x/index.tsx') => check(file, source).map((f) => f.rule);
const head = `import { View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { brandSurface, categoryColor, colors, space, useBrand, usePoster } from '@/constants/theme';
`;
const screen = (body, setup = '') => `${head}export function X({ picked, kinds }) {\n  const brand = useBrand();\n  ${setup}\n  return (${body});\n}\n`;

test('blue text on flamingo fails, ink passes', () => {
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: brandSurface.flamingo }}><ThemedText tone="accent">Hi</ThemedText></View>`)), ['pairing']);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: brand.accentContainer }}><ThemedText style={{ color: brand.accent }}>Hi</ThemedText></View>`)), ['pairing']);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: brandSurface.flamingo }}><ThemedText style={{ color: brandSurface.ink }}>Hi</ThemedText></View>`)), []);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: brand.accentContainer }}><ThemedText tone="onAccentContainer">Hi</ThemedText></View>`)), []);
});

test('the surface is found through variables, style constants and wrappers', () => {
  const viaConst = `${head}const box = { padding: space.lg, backgroundColor: brandSurface.flamingo };\nexport function X() {\n  return (<View style={[box, { gap: space.sm }]}><View><ThemedText tone="accent">Hi</ThemedText></View></View>);\n}\n`;
  assert.deepEqual(rules(viaConst), ['pairing']);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: soft }}><ThemedText tone="dealText">Hi</ThemedText></View>`, 'const { soft } = categoryColor(kinds);')), ['pairing']);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: p.bg }}><ThemedText style={{ color: p.fg }}>Hi</ThemedText><ThemedText style={{ color: brand.accent }}>No</ThemedText></View>`, 'const p = usePoster();')), ['pairing']);
});

test('a ternary passes when each colour has a ground it is allowed on', () => {
  const chip = `<View style={{ backgroundColor: picked ? brand.selected : colors.fill }}><ThemedText style={{ color: picked ? brand.onSelected : colors.label }}>Hi</ThemedText></View>`;
  assert.deepEqual(rules(screen(chip)), []);
  assert.deepEqual(rules(screen(chip.replace('brand.onSelected', 'brand.onAccent'))), ['pairing']);
});

test('what cannot be known is left alone', () => {
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: bg }}><ThemedText tone="accent">Hi</ThemedText></View>`, 'const bg = pick();')), []);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: brandSurface.flamingo }}><Other><ThemedText tone="accent">Hi</ThemedText></Other></View>`)), []);
  assert.deepEqual(rules(screen(`<ThemedText tone="accent">Hi</ThemedText>`)), []);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: picked ? brand.accent : 'transparent' }}><ThemedText style={{ color: picked ? brand.onAccent : brand.accent }}>Hi</ThemedText></View>`)), []);
});

test('plain text on a fixed colour needs OnSoft', () => {
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: brandSurface.flamingo }}><ThemedText>Hi</ThemedText></View>`)), ['bare-text']);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: brandSurface.flamingo }}><OnSoft.Provider value><ThemedText>Hi</ThemedText><ThemedText tone="secondaryLabel">x</ThemedText></OnSoft.Provider></View>`)), []);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: colors.surface }}><ThemedText>Hi</ThemedText></View>`)), []);
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: colors.surface }}><ThemedText tone="accent">Hi</ThemedText></View>`)), ['pairing']);
});

test('raw values', () => {
  assert.deepEqual(rules(screen(`<View style={{ backgroundColor: '#FAC7E1' }} />`)), ['raw-color']);
  assert.deepEqual(rules(screen(`<View style={{ borderColor: 'white', boxShadow: '0 1px rgba(0,0,0,0.2)' }} />`)), ['raw-color', 'raw-color']);
  assert.deepEqual(rules(screen(`<View style={{ padding: 12, gap: space.md + 2, marginTop: -4, borderRadius: 10 }} />`)), ['raw-space', 'raw-space', 'raw-space', 'raw-radius']);
  assert.deepEqual(rules(screen(`<View style={{ padding: 0, gap: space.md, margin: space.xs * 2, borderRadius: 0 }} />`)), []);
  assert.deepEqual(rules(screen(`<View style={{ padding: picked ? 12 : 8, gap: picked ? space.md : 4, margin: picked ? 0 : space.sm }} />`)), ['raw-space', 'raw-space']);
  assert.deepEqual(rules(screen(`<View style={{ paddingTop: (picked ? 0 : top) + space.sm }} />`, 'const top = 1;')), []);
  assert.deepEqual(rules(screen(`<ThemedText style={{ fontSize: 13, fontWeight: '700', lineHeight: 18 }}>Hi</ThemedText>`)), ['raw-type', 'raw-type', 'raw-type']);
  assert.deepEqual(rules(screen(`<View />`, 'const a = withTiming(1, { duration: 250 }); const b = FadeIn.duration(200); const c = withSpring(1, { damping: 12 });')), ['raw-motion', 'raw-motion', 'raw-motion']);
});

test('banned APIs, raw Text and its spans', () => {
  assert.deepEqual(rules(`import { Alert, Pressable, View } from 'react-native';\nimport { Ionicons } from '@expo/vector-icons';\n`), ['banned-api', 'banned-api', 'banned-api']);
  assert.deepEqual(rules(`import { Pressable } from 'react-native';\n`, 'src/components/x.tsx'), []);
  const text = `import { Text } from 'react-native';\nimport { ThemedText } from '@/components/themed-text';\nexport const X = () => (<>{BODY}</>);\n`;
  assert.deepEqual(rules(text.replace('{BODY}', '<Text>Hi</Text>'), 'src/screens/x.tsx'), ['raw-text']);
  assert.deepEqual(rules(text.replace('{BODY}', '<ThemedText>Hi <Text>there</Text></ThemedText>'), 'src/screens/x.tsx'), []);
  assert.deepEqual(rules(screen(`<ThemedText allowFontScaling={false}>Hi</ThemedText>`)), ['banned-api']);
  assert.deepEqual(rules(screen(`<View style={{ shadowColor: colors.label, elevation: 2 }} />`)), ['banned-api', 'banned-api']);
});

test('tone, and two filled buttons', () => {
  assert.deepEqual(rules(screen(`<ThemedText style={{ color: colors.secondaryLabel }}>Hi</ThemedText>`)), ['tone']);
  assert.deepEqual(rules(screen(`<View><Button label="a" /><Button label="b" /></View>`)), ['filled-pair']);
  assert.deepEqual(rules(screen(`<View><Button label="a" /><Button label="b" variant="plain" /></View>`)), []);
});

test('design-ok excuses its line, and only with a reason', () => {
  assert.deepEqual(rules(screen(`<View\n    // design-ok: a mask\n    style={{ backgroundColor: 'black' }} />`)), []);
  assert.deepEqual(rules(screen(`<View\n    // design-ok:\n    style={{ backgroundColor: 'black' }} />`)), ['raw-color']);
});

test('usage cards are read from the doc comment', () => {
  const source = `/**\n * A row.\n * @use Grouped rows in settings\n *   and forms.\n * @not A feed entry (\`FeedRow\`).\n * @limit One action.\n */\nexport function ListRow() { return null; }\n\nexport function Bare() { return null; }\nexport const useThing = () => 1;\n`;
  const [row, bare, ...rest] = cards('src/components/form.tsx', source);
  assert.deepEqual([row.name, row.use, row.not, row.limit], ['ListRow', 'Grouped rows in settings and forms.', 'A feed entry (`FeedRow`).', 'One action.']);
  assert.deepEqual([bare.name, bare.use, rest.length], ['Bare', undefined, 0]);
});
