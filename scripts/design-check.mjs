// The design rules as code (docs/design/README.md "The check"). Reads UI files as syntax trees and reports what breaks
// a rule, with what to use instead.
//
//   npm run design:check                 every UI file under src/, and the component index
//   npm run design:check -- <file> …     only these
//   npm run design:check -- --rules      the rules, one line each
//   npm run design:check -- --exceptions every `design-ok:` in the code, to review
//   npm run design:check -- --index      rewrite the generated index in docs/design/COMPONENTS.md
//   … --hook                             Claude Code PostToolUse: reads the edit from stdin, exit 2 on a finding
//
// A real exception: `// design-ok: <why>` on the line or the line above it. Tests: scripts/design-check.test.mjs.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { pairings } = await import(pathToFileURL(path.join(root, 'src/constants/palette.ts')).href);

export const RULES = {
  'raw-color': 'A colour written out. Take it from the theme: `colors.*`, `useBrand()`, `categoryColor()`; tint with `withAlpha(color, alpha)`.',
  'raw-type': 'Font size, weight, family, line height or tracking set by hand. Use `ThemedText` with a `variant` (FOUNDATIONS.md "Typography").',
  'raw-text': '`Text` from react-native. Use `ThemedText`, so the text has a type role and a tone.',
  'raw-space': 'Spacing as a number, or a `space` token plus or minus a number. Use one `space.*` step (4-pt grid, FOUNDATIONS.md "Spacing").',
  'raw-radius': 'A corner radius as a number. Use `radius.*` (FOUNDATIONS.md "Shape").',
  'raw-motion': 'A duration, delay or spring written out. Use `duration.*`, `spring.*`, `stagger.*` or a preset from `components/motion.tsx` (MOTION.md).',
  'banned-api': 'An API the design system replaces.',
  pairing: 'This colour is not allowed on the surface under it (`pairings` in src/constants/palette.ts, FOUNDATIONS.md "Pairings").',
  'bare-text': 'Plain `ThemedText` on a fixed brand colour takes the canvas label, which is unreadable there in one colour scheme.',
  tone: 'Text colour set through `style` where `ThemedText` has a `tone` for it.',
  'filled-pair': 'Two filled buttons side by side. One filled primary; the other is `tonal` or `plain` (COMPONENTS.md "Sheet").',
  'usage-card': 'A shared component without a usage card. Add `@use` and `@not` to its doc comment (COMPONENTS.md "Usage cards").',
  'usage-index': 'The generated index in docs/design/COMPONENTS.md is out of date. Run `npm run design:check -- --index`.',
};

const BANNED_IMPORTS = {
  'react-native': {
    Alert: 'Use `confirm()` (utils/confirm.ts) or a `Sheet`: never a native alert.',
    Modal: 'Use a sheet route with `sheetScreenOptions` and the `Sheet` body.',
    ActivityIndicator: 'Use a `Skeleton` shaped like the content, or `busy` on the `Button`.',
    TouchableOpacity: 'Use `Touchable`.',
    TouchableHighlight: 'Use `Touchable`.',
    TouchableWithoutFeedback: 'Use `Touchable`.',
    Button: 'Use `Button` from `@/components/button`.',
  },
};
const BANNED_MODULES = {
  '@expo/vector-icons': 'Use `Icon` (components/icon.tsx) with a name from the theme\'s `icons`.',
  'react-native-vector-icons': 'Use `Icon` (components/icon.tsx) with a name from the theme\'s `icons`.',
};
const SHADOW_PROPS = new Set(['shadowColor', 'shadowOffset', 'shadowOpacity', 'shadowRadius', 'elevation']);
const TYPE_PROPS = new Set(['fontSize', 'lineHeight', 'fontWeight', 'fontFamily', 'letterSpacing']);
const SPACE_PROP = /^(padding|margin)(Top|Bottom|Left|Right|Horizontal|Vertical|Start|End|Block|Inline)?$|^(gap|rowGap|columnGap)$/;
const RADIUS_PROP = /^border.*Radius$/;
const COLOR_PROP = /color$/i;
const COLOR_IN_STRING = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgb|hsl)a?\(/i;
const NAMED_COLORS = new Set(['white', 'black', 'red', 'green', 'blue', 'gray', 'grey', 'yellow', 'orange', 'pink', 'purple']);
/** The tones of `ThemedText`, as the colour they resolve to. */
const TONES = {
  label: 'colors.label',
  secondaryLabel: 'colors.secondaryLabel',
  tertiaryLabel: 'colors.tertiaryLabel',
  destructive: 'colors.destructive',
  accent: 'brand.accent',
  onAccent: 'brand.onAccent',
  onAccentContainer: 'brand.onAccentContainer',
  dealText: 'brand.dealText',
};
const TONE_OF = Object.fromEntries(Object.entries(TONES).map(([tone, token]) => [token, tone]));
/** Hooks and helpers whose result is a palette. */
const PALETTE_CALLS = { useBrand: 'brand', usePoster: 'poster', categoryColor: 'categoryColors.*' };
const THEME_ROOTS = new Set(['colors', 'brandSurface', 'brandArt', 'onSoft', 'onPoster', 'categoryColors', 'signColors']);
/** Elements that draw nothing of their own: text inside them stands on whatever is behind. */
const SEE_THROUGH = new Set(['View', 'ScrollView', 'Pressable', 'Touchable', 'SafeAreaView', 'KeyboardAvoidingView', 'Fragment', 'Appear', 'Swap', 'StaggerIn', 'Pop', 'ThemedText', 'Provider', 'OnSoft']);
/** Components that are a surface. */
const SURFACE_COMPONENTS = { Poster: 'poster.bg', PosterBase: 'poster.base', Card: 'colors.surface' };
const SURFACE_STYLES = { cardSurface: 'colors.surface' };
const UNKNOWN = '?';
/** `transparent` or no value: the ground is whatever is behind. */
const BEHIND = '^';

const normalise = (token) => token.replace(/^categoryColors\.(?!on$|\*)[a-z]+/, 'categoryColors.*').replace(/^signColors\..+/, 'signColors.*');
const groupsOf = Object.entries(pairings).flatMap(([name, rule]) => rule.surfaces.map((surface) => [surface, name]));
const surfaceGroup = (token) => groupsOf.find(([surface]) => surface === token)?.[1];
const CANVAS_LABELS = ['colors.label', 'colors.secondaryLabel', 'colors.tertiaryLabel'];
const allowedOn = (group) => {
  const rule = pairings[group];
  return [...rule.text, ...(rule.quiet ?? []), ...(rule.bare ? CANVAS_LABELS : [])];
};

const isUi = (rel) => /^src\/.+\.tsx?$/.test(rel) && !/^src\/(constants|i18n)\//.test(rel) && !/\.test\.tsx?$/.test(rel) && !rel.endsWith('.d.ts');
const isShared = (rel) => /^src\/components\/[^/]+\.tsx$/.test(rel);
const baseOf = (rel) => rel.replace(/\.(ios|android|web|native)\.tsx$/, '.tsx');

/** The findings of one file: `{ rule, line, message }[]`. `rel` is the path from the repo root, with forward slashes. */
export function check(rel, source) {
  const sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lines = source.split('\n');
  const findings = [];
  const lineOf = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const excused = (line) => [lines[line - 1], lines[line - 2]].some((text) => /design-ok:\s*\S/.test(text ?? ''));
  const report = (rule, node, detail) => {
    const line = lineOf(node);
    if (!excused(line)) findings.push({ rule, line, message: detail ? `${RULES[rule]} ${detail}` : RULES[rule] });
  };
  const inComponents = rel.startsWith('src/components/');

  // --- Names: what a variable stands for -------------------------------------------------------------------------

  /** The declaration of `name` as seen from `from`, by walking out through the scopes. `null`: a parameter or unknown. */
  const lookup = (from, name) => {
    for (let node = from.parent; node; node = node.parent) {
      if (ts.isFunctionLike(node) && node.parameters.some((p) => p.name.getText(sf).split(/\W+/).includes(name))) return null;
      const statements = ts.isSourceFile(node) || ts.isBlock(node) || ts.isCaseClause(node) ? node.statements : [];
      for (const statement of statements) {
        if (!ts.isVariableStatement(statement)) continue;
        for (const decl of statement.declarationList.declarations) {
          if (ts.isIdentifier(decl.name) && decl.name.text === name) return { init: decl.initializer };
          if (ts.isObjectBindingPattern(decl.name)) {
            const element = decl.name.elements.find((e) => ts.isIdentifier(e.name) && e.name.text === name);
            if (element) return { init: decl.initializer, key: (element.propertyName ?? element.name).getText(sf) };
          }
        }
      }
    }
    return undefined;
  };
  const unwrap = (node) => {
    while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
    return node;
  };

  /** The palette names an expression can be: `['brand.accent']`, two for a ternary, `'?'` where we can't tell. */
  const tokensOf = (expr, depth = 0) => {
    const node = unwrap(expr);
    if (!node || depth > 4) return [UNKNOWN];
    if (ts.isConditionalExpression(node)) return [...tokensOf(node.whenTrue, depth), ...tokensOf(node.whenFalse, depth)];
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) return tokensOf(node.right, depth);
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) return [...tokensOf(node.left, depth), ...tokensOf(node.right, depth)];
      return [UNKNOWN];
    }
    if (ts.isStringLiteralLike(node)) return node.text === 'transparent' ? [BEHIND] : [UNKNOWN];
    if (node.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(node) && node.text === 'undefined')) return [BEHIND];
    // A property path: root.a.b or root[x].a
    const keys = [];
    let head = node;
    while (ts.isPropertyAccessExpression(head) || ts.isElementAccessExpression(head)) {
      keys.unshift(ts.isPropertyAccessExpression(head) ? head.name.text : ts.isStringLiteralLike(head.argumentExpression) ? head.argumentExpression.text : '*');
      head = unwrap(head.expression);
    }
    const withKeys = (prefix) => normalise([prefix, ...keys].join('.'));
    if (ts.isCallExpression(head) && ts.isIdentifier(head.expression) && PALETTE_CALLS[head.expression.text]) return [withKeys(PALETTE_CALLS[head.expression.text])];
    if (!ts.isIdentifier(head)) return [UNKNOWN];
    const found = lookup(head, head.text);
    if (found === undefined) return THEME_ROOTS.has(head.text) ? [withKeys(head.text)] : [UNKNOWN];
    if (found === null || !found.init) return [UNKNOWN];
    const bases = tokensOf(found.init, depth + 1);
    const tail = [...(found.key ? [found.key] : []), ...keys];
    if (!tail.length) return bases;
    return bases.map((base) => (base === UNKNOWN ? UNKNOWN : normalise([base, ...tail].join('.'))));
  };

  // --- Styles: the object literals behind a `style` ---------------------------------------------------------------

  const styleObjects = (expr, depth = 0) => {
    const node = unwrap(expr);
    if (!node || depth > 5) return [];
    if (ts.isObjectLiteralExpression(node)) return [node];
    if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap((e) => styleObjects(e, depth));
    if (ts.isConditionalExpression(node)) return [...styleObjects(node.whenTrue, depth), ...styleObjects(node.whenFalse, depth)];
    if (ts.isBinaryExpression(node)) return [...styleObjects(node.left, depth), ...styleObjects(node.right, depth)];
    if (ts.isCallExpression(node)) return node.arguments[0] ? styleObjects(node.arguments[0], depth) : [];
    if (ts.isIdentifier(node)) {
      const found = lookup(node, node.text);
      return found?.init && !found.key ? styleObjects(found.init, depth + 1) : [];
    }
    if (ts.isPropertyAccessExpression(node)) return styleObjects(node.expression, depth + 1).flatMap((o) => propsNamed(o, node.name.text, depth + 1).flatMap((v) => styleObjects(v, depth + 1)));
    return [];
  };
  /** The values a style object gives `name`, through its spreads. A shorthand `{ color }` gives the identifier. */
  const propsNamed = (object, name, depth = 0) =>
    object.properties.flatMap((p) => {
      if (ts.isSpreadAssignment(p)) {
        const spread = unwrap(p.expression);
        if (name === 'backgroundColor' && ts.isIdentifier(spread) && SURFACE_STYLES[spread.text]) return [spread];
        return depth > 5 ? [] : styleObjects(spread, depth + 1).flatMap((o) => propsNamed(o, name, depth + 1));
      }
      if (p.name?.getText(sf) !== name) return [];
      return ts.isPropertyAssignment(p) ? [p.initializer] : ts.isShorthandPropertyAssignment(p) ? [p.name] : [];
    });
  const styleTokens = (styleExpr, name) => {
    const values = styleObjects(styleExpr).flatMap((o) => propsNamed(o, name));
    return values.flatMap((v) => (ts.isIdentifier(v) && SURFACE_STYLES[v.text] ? [SURFACE_STYLES[v.text]] : tokensOf(v)));
  };

  // --- JSX: which colour sits on which ---------------------------------------------------------------------------

  const attr = (el, name) => el.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText(sf) === name);
  const attrExpr = (a) => (a?.initializer && ts.isJsxExpression(a.initializer) ? a.initializer.expression : a?.initializer);
  const literals = (expr) => {
    const node = unwrap(expr);
    if (!node) return [];
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)];
    return [UNKNOWN];
  };

  const pair = (node, fg, ctx, bare) => {
    const surfaces = ctx.surface;
    if (!surfaces?.length || surfaces.includes(UNKNOWN)) return;
    const groups = [...new Set(surfaces.map(surfaceGroup))];
    if (groups.includes(undefined)) return;
    for (const token of new Set(fg)) {
      if (token === UNKNOWN || token === BEHIND || groups.some((g) => allowedOn(g).includes(token))) continue;
      const where = `${surfaces.join(' / ')} (${groups.join(', ')})`;
      const allowed = [...new Set(groups.flatMap(allowedOn))].join(', ') || 'no text at all: it is a shape';
      if (bare) report('bare-text', node, `Under it: ${where}. Give it a colour allowed there (${allowed}) or wrap the block in \`<OnSoft.Provider value>\`.`);
      else report('pairing', node, `\`${token}\` on ${where}. Allowed there: ${allowed}.`);
    }
  };

  let rnText;
  const visitElement = (node, el, ctx) => {
    const tag = el.tagName.getText(sf);
    if (tag === rnText && !ctx.inText) report('raw-text', node, 'A span inside a `ThemedText` may stay `Text`.');
    const last = tag.split('.').pop();
    const style = attrExpr(attr(el, 'style'));
    let next = ctx;

    if (tag === 'OnSoft.Provider' || tag === 'OnSoft') {
      const value = unwrap(attrExpr(attr(el, 'value')));
      const soft = !value || value.kind === ts.SyntaxKind.TrueKeyword ? 'soft' : value.kind === ts.SyntaxKind.FalseKeyword ? false : ts.isStringLiteralLike(value) && (value.text === 'poster' || value.text === 'ink') ? value.text : UNKNOWN;
      next = { ...ctx, soft };
    }
    // The ink base turns its text flamingo by itself (`PosterBase` sets `OnSoft` to 'ink').
    if (tag === 'PosterBase') next = { ...next, soft: 'ink' };

    const own = [...(SURFACE_COMPONENTS[tag] ? [SURFACE_COMPONENTS[tag]] : []), ...styleTokens(style, 'backgroundColor')];
    const painted = styleObjects(style).some((o) => propsNamed(o, 'experimental_backgroundImage').length);
    if (own.length || painted) next = { ...next, surface: painted ? [UNKNOWN] : own.flatMap((token) => (token === BEHIND ? (ctx.surface ?? [UNKNOWN]) : [token])) };

    // This element's own colour, against what it stands on.
    if (tag === 'ThemedText') {
      const fromStyle = styleTokens(style, 'color');
      const tone = attr(el, 'tone');
      if (fromStyle.length) {
        const before = findings.length;
        pair(node, fromStyle, next);
        const values = styleObjects(style).flatMap((o) => propsNamed(o, 'color'));
        // Only where the colour is right: a wrong one gets the pairing finding, not a hint to spell it as a tone.
        const plain = findings.length === before && values.length === 1 && fromStyle.length === 1 && TONE_OF[fromStyle[0]];
        if (plain) report('tone', node, `Write \`tone="${plain}"\`.`);
      } else if (next.soft !== UNKNOWN) {
        const tones = tone ? literals(attrExpr(tone)) : ['label'];
        const onSoft = (name) => (next.soft && (name === 'label' || name === 'secondaryLabel') ? (next.soft === 'ink' ? `brandSurface.${name === 'label' ? 'onInk' : 'onInkMuted'}` : `${next.soft === 'poster' ? 'onPoster' : 'onSoft'}.${name}`) : (TONES[name] ?? UNKNOWN));
        pair(node, tones.map((name) => (name === UNKNOWN ? UNKNOWN : onSoft(name))), next, !tone && !next.soft);
      }
    } else {
      const colour = [attrExpr(attr(el, 'color')), attrExpr(attr(el, 'tintColor'))].filter(Boolean).flatMap((e) => tokensOf(e));
      pair(node, [...colour, ...styleTokens(style, 'color')], next);
    }

    // A component we don't know draws its own ground: stop guessing below it.
    const through = SEE_THROUGH.has(last) || SURFACE_COMPONENTS[tag];
    const below = { ...(through ? next : { ...next, surface: [UNKNOWN] }), inText: ctx.inText || tag === 'ThemedText' || tag === rnText };
    for (const p of el.attributes.properties) visit(p, { ...below, surface: [UNKNOWN], inText: false });
    if (ts.isJsxElement(node)) {
      filledPair(node);
      for (const child of node.children) visit(child, below);
    }
  };

  const filledPair = (parent) => {
    const filled = parent.children.filter((child) => {
      const el = ts.isJsxElement(child) ? child.openingElement : ts.isJsxSelfClosingElement(child) ? child : undefined;
      if (el?.tagName.getText(sf) !== 'Button') return false;
      const variant = attr(el, 'variant');
      return !variant || literals(attrExpr(variant)).every((v) => v === 'filled');
    });
    if (filled.length > 1) report('filled-pair', filled[1]);
  };

  // --- The walk --------------------------------------------------------------------------------------------------

  const number = (node) => {
    const n = unwrap(node);
    if (n && ts.isPrefixUnaryExpression(n) && ts.isNumericLiteral(n.operand)) return -Number(n.operand.text);
    // `wide ? 12 : 8`: a raw number in either branch counts; 0 (`bar ? 0 : insets.top`) is no value.
    if (n && ts.isConditionalExpression(n)) return number(n.whenTrue) || number(n.whenFalse) || undefined;
    return n && ts.isNumericLiteral(n) ? Number(n.text) : undefined;
  };
  const isSpaceToken = (node) => ts.isPropertyAccessExpression(node) && node.expression.getText(sf) === 'space';

  const visit = (node, ctx) => {
    if (ts.isImportDeclaration(node)) {
      const from = node.moduleSpecifier.text;
      if (BANNED_MODULES[from]) report('banned-api', node, `\`${from}\`: ${BANNED_MODULES[from]}`);
      const named = node.importClause?.namedBindings;
      for (const spec of named && ts.isNamedImports(named) && !node.importClause.isTypeOnly ? named.elements : []) {
        const name = (spec.propertyName ?? spec.name).text;
        if (spec.isTypeOnly) continue;
        // `Working` is the one spinner: work on the server while you look, never loading (COMPONENTS.md).
        const spinnerHome = name === 'ActivityIndicator' && rel === 'src/components/working.tsx';
        if (BANNED_IMPORTS[from]?.[name] && !spinnerHome) report('banned-api', spec, `\`${name}\`: ${BANNED_IMPORTS[from][name]}`);
        if (from === 'react-native' && name === 'Text' && rel !== 'src/components/themed-text.tsx') rnText = spec.name.text;
        if (from === 'react-native' && name === 'Pressable' && !inComponents) report('banned-api', spec, '`Pressable`: use `Touchable`, which brings the pressed state, the ripple and the link.');
        if ((from === 'expo-symbols' || from === '@/components/symbol') && name === 'SymbolView' && !inComponents) report('banned-api', spec, '`SymbolView`: use `Icon` (components/icon.tsx).');
      }
      return;
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const owner = node.parent;
      const colourSlot = (ts.isPropertyAssignment(owner) && COLOR_PROP.test(owner.name.getText(sf))) || (ts.isJsxAttribute(owner) && COLOR_PROP.test(owner.name.getText(sf)));
      if (COLOR_IN_STRING.test(node.text) || (colourSlot && NAMED_COLORS.has(node.text.toLowerCase()))) report('raw-color', node, `Found \`${node.text.slice(0, 40)}\`.`);
    }
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText(sf);
      const value = number(node.initializer);
      const init = unwrap(node.initializer);
      if (TYPE_PROPS.has(name) && (value !== undefined || (ts.isStringLiteralLike(init) && init.text !== 'inherit'))) report('raw-type', node, `Found \`${node.getText(sf)}\`.`);
      if (SPACE_PROP.test(name) && value) report('raw-space', node, `Found \`${node.getText(sf)}\`.`);
      if (RADIUS_PROP.test(name) && value) report('raw-radius', node, `Found \`${node.getText(sf)}\`.`);
      if (SHADOW_PROPS.has(name)) report('banned-api', node, `\`${name}\`: use \`boxShadow: shadow.floating\`, \`shadow.fab\` or \`shadow.sticker\`.`);
      if ((name === 'duration' || name === 'delay') && value) report('raw-motion', node, `Found \`${node.getText(sf)}\`.`);
      if ((name === 'damping' || name === 'stiffness' || name === 'mass') && value !== undefined) report('raw-motion', node, `Found \`${node.getText(sf)}\`.`);
    }
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken].includes(node.operatorToken.kind)) {
      const [a, b] = [unwrap(node.left), unwrap(node.right)];
      if ((isSpaceToken(a) && number(b) !== undefined) || (isSpaceToken(b) && number(a) !== undefined)) report('raw-space', node, `Found \`${node.getText(sf)}\`.`);
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ['duration', 'delay'].includes(node.expression.name.text) && number(node.arguments[0])) {
      report('raw-motion', node, `Found \`.${node.expression.name.text}(${node.arguments[0].getText(sf)})\`.`);
    }
    if (ts.isJsxAttribute(node) && node.name.getText(sf) === 'allowFontScaling' && unwrap(attrExpr(node))?.kind === ts.SyntaxKind.FalseKeyword) {
      report('banned-api', node, '`allowFontScaling={false}`: text always scales (README rule 6).');
    }
    if (ts.isJsxElement(node)) return visitElement(node, node.openingElement, ctx);
    if (ts.isJsxSelfClosingElement(node)) return visitElement(node, node, ctx);
    ts.forEachChild(node, (child) => visit(child, ctx));
  };
  visit(sf, { surface: null, soft: false, inText: false });

  return findings.sort((a, b) => a.line - b.line);
}

// --- Usage cards ---------------------------------------------------------------------------------------------------

/** The shared components a file exports, each with its usage card when it has one. */
export function cards(rel, source) {
  const sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  for (const statement of sf.statements) {
    if (!statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    const names = ts.isFunctionDeclaration(statement) && statement.name
      ? [statement.name.text]
      : ts.isVariableStatement(statement)
        ? statement.declarationList.declarations.filter((d) => d.initializer && !/^createContext\b/.test(d.initializer.getText(sf)) && /=>|\bfunction\b/.test(d.initializer.getText(sf))).map((d) => d.name.getText(sf))
        : [];
    const comment = (ts.getLeadingCommentRanges(source, statement.getFullStart()) ?? []).map((r) => source.slice(r.pos, r.end)).join('\n');
    const tag = (name) => {
      const match = new RegExp(`@${name}\\s+([\\s\\S]*?)(?=\\n\\s*\\*\\s*@|\\*/)`).exec(comment)?.[1];
      return match?.replace(/\s*\n\s*\*\s*/g, ' ').trim();
    };
    for (const name of names.filter((n) => /^[A-Z][A-Za-z0-9]*$/.test(n))) {
      out.push({ name, file: rel, line: sf.getLineAndCharacterOfPosition(statement.getStart(sf)).line + 1, use: tag('use'), not: tag('not'), limit: tag('limit') });
    }
  }
  return out;
}

const read = (rel) => readFileSync(path.join(root, rel), 'utf8');
const walk = (dir) => readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const sharedFiles = () => walk('src/components').filter(isShared).sort();

/** Every shared component once: the card may sit in any platform file of the same name. */
function catalogue() {
  const byKey = new Map();
  for (const rel of sharedFiles()) {
    for (const card of cards(rel, read(rel))) {
      const key = `${baseOf(rel)}#${card.name}`;
      const known = byKey.get(key);
      // The card belongs in the file without a platform suffix when there is one.
      const home = !known || rel === baseOf(rel) ? card : known;
      const text = known?.use ? known : card;
      byKey.set(key, { name: card.name, file: home.file, line: home.line, use: text.use, not: text.not, limit: text.limit });
    }
  }
  return [...byKey.values()];
}
const complete = (card) => card.use && card.not;

const START = '<!-- usage:start (generated by `npm run design:check -- --index` from the usage cards; do not edit) -->';
const END = '<!-- usage:end -->';
function indexTable() {
  const cell = (text) => (text ?? '').replace(/\|/g, '\\|');
  const rows = catalogue().filter(complete).sort((a, b) => a.name.localeCompare(b.name));
  return ['| Component | Use for | Not for (use instead) | Limits |', '|---|---|---|---|', ...rows.map((c) => `| \`${c.name}\` (\`${path.basename(c.file)}\`) | ${cell(c.use)} | ${cell(c.not)} | ${cell(c.limit)} |`)].join('\n');
}
const DOC = 'docs/design/COMPONENTS.md';
function withIndex(doc) {
  const [a, b] = [doc.indexOf(START), doc.indexOf(END)];
  return a < 0 || b < 0 ? undefined : `${doc.slice(0, a)}${START}\n${indexTable()}\n${doc.slice(b)}`;
}

// --- Command line --------------------------------------------------------------------------------------------------

function checkFiles(files, whole) {
  const all = [];
  for (const rel of files.filter(isUi)) for (const f of check(rel, read(rel))) all.push({ file: rel, ...f });
  const touched = new Set(files.map(baseOf));
  for (const card of catalogue()) {
    if (!complete(card) && (whole || touched.has(baseOf(card.file)))) all.push({ file: card.file, rule: 'usage-card', line: card.line, message: `${RULES['usage-card']} Component: \`${card.name}\`.` });
  }
  if (whole) {
    const doc = read(DOC).replace(/\r\n/g, '\n');
    if (withIndex(doc) !== doc) all.push({ file: DOC, rule: 'usage-index', line: 1, message: RULES['usage-index'] });
  }
  return all;
}
const print = (findings) => findings.map((f) => `${f.file}:${f.line}  [${f.rule}] ${f.message}`).join('\n');

async function main(args) {
  if (args.includes('--rules')) return console.log(Object.entries(RULES).map(([id, text]) => `${id}: ${text}`).join('\n'));
  if (args.includes('--index')) {
    const doc = read(DOC).replace(/\r\n/g, '\n');
    const next = withIndex(doc);
    if (!next) throw new Error(`${DOC} has no usage:start / usage:end markers`);
    writeFileSync(path.join(root, DOC), next);
    return console.log(`${DOC}: index written, ${catalogue().filter(complete).length} components.`);
  }
  if (args.includes('--exceptions')) {
    const hits = walk('src').filter(isUi).flatMap((rel) => read(rel).split('\n').flatMap((text, i) => (/design-ok:/.test(text) ? [`${rel}:${i + 1}  ${text.trim()}`] : [])));
    return console.log(hits.join('\n') || 'No exceptions.');
  }
  if (args.includes('--hook')) {
    let input = '';
    for await (const chunk of process.stdin) input += chunk;
    const file = JSON.parse(input || '{}').tool_input?.file_path;
    const rel = file ? path.relative(root, path.resolve(file)).replace(/\\/g, '/') : '';
    if (!isUi(rel)) return;
    const findings = checkFiles([rel], false);
    if (!findings.length) return;
    console.error(`Design check: ${findings.length} finding(s) in the file you just edited. Fix them now. A real exception needs \`// design-ok: <why>\` on that line.\n${print(findings)}`);
    process.exit(2);
  }
  const files = args.filter((a) => !a.startsWith('--')).map((a) => path.relative(root, path.resolve(a)).replace(/\\/g, '/'));
  const findings = checkFiles(files.length ? files : walk('src'), !files.length);
  if (!findings.length) return console.log('Design check: clean.');
  console.log(print(findings));
  const count = Object.entries(Object.groupBy(findings, (f) => f.rule)).map(([rule, list]) => `${rule} ${list.length}`).join(', ');
  console.log(`\nDesign check: ${findings.length} finding(s): ${count}.`);
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
