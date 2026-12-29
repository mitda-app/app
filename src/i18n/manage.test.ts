import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import * as base from './manage/base.ts';

// In a browser the texts of the manage area come with the area (manage-texts.tsx). These tests follow the imports from
// the routes: what a guest page reaches may read only base.ts, and nothing may read the rest while its module loads.

const SRC = fileURLToPath(new URL('..', import.meta.url));
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => join(SRC, f));
const known = new Set(files);
const name = (f: string) => relative(SRC, f).replaceAll('\\', '/');

const parsed = new Map<string, ts.SourceFile>();
const source = (f: string) => parsed.get(f) ?? parsed.set(f, ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true)).get(f)!;

/** Every file an import can mean: all platforms, as each has to find its texts. */
function resolve(from: string, spec: string) {
  const at = spec.startsWith('@/') ? join(SRC, spec.slice(2)) : spec.startsWith('.') ? join(dirname(from), spec) : undefined;
  if (!at) return [];
  const bare = at.replace(/\.tsx?$/, '');
  return ['', '/index'].flatMap((dir) => ['', '.web', '.native', '.ios', '.android'].flatMap((os) => ['.ts', '.tsx'].map((ext) => join(`${bare}${dir}${os}${ext}`)))).filter((f) => known.has(f));
}

/** The files `f` loads, `import()` and `require()` too; types load nothing. */
function imports(f: string) {
  const out: string[] = [];
  const visit = (n: ts.Node): void => {
    const spec =
      ts.isImportDeclaration(n) && n.importClause?.phaseModifier !== ts.SyntaxKind.TypeKeyword ? n.moduleSpecifier
      : ts.isExportDeclaration(n) && !n.isTypeOnly ? n.moduleSpecifier
      : ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || n.expression.getText() === 'require') ? n.arguments[0]
      : undefined;
    if (spec && ts.isStringLiteral(spec)) out.push(...resolve(f, spec.text));
    ts.forEachChild(n, visit);
  };
  visit(source(f));
  return out;
}

function reach(roots: string[]) {
  const seen = new Set(roots);
  for (const f of seen) if (!name(f).startsWith('i18n/')) for (const next of imports(f)) seen.add(next);
  return [...seen].filter((f) => !name(f).startsWith('i18n/'));
}

/** The `manage.` texts named inside a node: a key, or for one built at runtime the part that stands fixed. */
function keysIn(node: ts.Node) {
  const out: { key: string; open: boolean }[] = [];
  const visit = (n: ts.Node): void => {
    const text = ts.isStringLiteralLike(n) || ts.isTemplateHead(n) ? n.text : '';
    if (text.startsWith('manage.')) out.push({ key: text.slice('manage.'.length), open: ts.isTemplateHead(n) || text.endsWith('.') });
    ts.forEachChild(n, visit);
  };
  visit(node);
  return out;
}

const flat = (o: object, path = ''): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${path}${k}.`) : [`${path}${k}`]));
const inBase = flat(base.de);
const rest: string[] = [];
for (const file of readdirSync(join(SRC, 'i18n/manage'))) {
  const area = file.replace('.ts', '');
  if (!['base', 'index', 'error', 'suggest', 'team'].includes(area)) rest.push(...flat((await import(`./manage/${file}`)).de, `${area}.`));
}
const names = (texts: string[], { key, open }: { key: string; open: boolean }) => texts.some((k) => (open ? k.startsWith(key) : k === key || k.startsWith(`${key}.`)));
/** Reads a text that only the manage area has. */
const missing = (key: { key: string; open: boolean }) => names(rest, key);

const routes = files.filter((f) => name(f).startsWith('app/'));
const inArea = (f: string) => name(f).startsWith('app/manage/');
const gated = (f: string) => source(f).text.includes('withManageTexts(');

test('a guest page reads no text that only the manage area loads', () => {
  const guest = reach(routes.filter((f) => !inArea(f) && !gated(f)));
  assert.ok(guest.length > 300, 'the imports are followed');
  const bad = guest.flatMap((f) => keysIn(source(f)).filter((k) => missing(k) || !names(inBase, k)).map(({ key }) => `${name(f)}: manage.${key}`));
  assert.deepEqual(bad, [], 'move these to src/i18n/manage/base.ts, or put the route in withManageTexts()');
});

test('the manage area waits for its texts, and has each of them once', () => {
  assert.ok(gated(join(SRC, 'app/manage/_layout.tsx')));
  assert.deepEqual(rest.filter((k) => inBase.includes(k)), []);
});

test('no text of the manage area is read while a module loads', () => {
  // The router reads the layouts below /manage before it draws them, and a sheet's module comes before its texts.
  const early = reach(routes.filter((f) => (inArea(f) && name(f).endsWith('_layout.tsx')) || (!inArea(f) && gated(f))));
  const runs = (n: ts.Node) => !ts.isFunctionLike(n) || (ts.isArrowFunction(n) && ts.isCallExpression(n.parent) && /\.(map|flatMap)$/.test(n.parent.expression.getText()));
  const bad = early.flatMap((f) => {
    const file = source(f);
    // A helper of the file that reads one (`const p = (key) => t(`manage.program.${key}`)`) counts where it is called.
    const helpers = new Set<string>();
    for (const s of file.statements) {
      const fns = ts.isVariableStatement(s) ? s.declarationList.declarations.map((d) => [d.name, d.initializer] as const) : ts.isFunctionDeclaration(s) ? [[s.name, s] as const] : [];
      for (const [id, fn] of fns) if (id && fn && ts.isFunctionLike(fn) && keysIn(fn).some(missing)) helpers.add(id.getText());
    }
    const out: string[] = [];
    const visit = (n: ts.Node): void => {
      if (!runs(n)) return;
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const called = n.expression.text;
        if (helpers.has(called) || (called === 't' && n.arguments.slice(0, 1).some((a) => keysIn(a).some(missing)))) out.push(`${name(f)}: ${n.getText().slice(0, 80)}`);
      }
      ts.forEachChild(n, visit);
    };
    visit(file);
    return out;
  });
  assert.deepEqual(bad, [], 'read them inside the component or a function');
});
