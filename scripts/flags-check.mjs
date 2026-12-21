// Run: node scripts/flags-check.mjs (part of npm run deploy:backend). Rules: docs/tech/FLAGS.md §3 and §9.
// Checks the flag registry (convex/lib/flags.ts) against itself, the code that reads it, and convex/flags-baseline.json
// (the keys and kinds of the last deploy: builds out there still read them).
//   node scripts/flags-check.mjs          check, exit 1 on any problem
//   node scripts/flags-check.mjs --save   check, then write the baseline from the current registry
import { readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(import.meta.dirname, '..');
const baselinePath = join(root, 'convex', 'flags-baseline.json');
/** Days a flag may outlive its expiry with a warning (and is warned about before it). */
export const GRACE_DAYS = 14;
/** The readers and which argument holds the key. */
export const READERS = { useFlag: 0, useVariant: 0, flagOn: 1, variantOf: 1 };
/** Where the readers are defined: they forward a typed key, not a read of their own. */
const DEFINERS = ['src/utils/flags.tsx', 'convex/flags.ts'];

const DAY = 86400000;
const dayOf = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s) ? Date.parse(`${s}T00:00:00Z`) : null);

/** The registry on its own. `today` is 'YYYY-MM-DD'. */
export function registryProblems(flags, retired, today) {
  const errors = [];
  const warnings = [];
  const now = dayOf(today);
  for (const [key, spec] of Object.entries(flags)) {
    const at = `convex/lib/flags.ts: flag '${key}'`;
    for (const field of ['owner', 'about', 'expires']) {
      if (typeof spec[field] !== 'string' || !spec[field].trim()) errors.push(`${at} has no ${field}: add it.`);
    }
    if (!['release', 'kill', 'experiment'].includes(spec.kind)) errors.push(`${at} has kind '${spec.kind}': use release, kill or experiment.`);
    if (spec.kind === 'experiment') {
      const variants = Array.isArray(spec.variants) ? spec.variants : [];
      if (variants.length < 2) errors.push(`${at} has ${variants.length} variant(s): an experiment needs at least 2.`);
      if (!variants.includes(spec.default)) errors.push(`${at} defaults to '${spec.default}', not one of its variants: pick one of ${variants.join(', ') || '(none)'}.`);
    }
    if (retired.includes(key)) errors.push(`${at} is also in RETIRED: a retired key is never used again, pick a new key.`);
    if (typeof spec.expires !== 'string' || !spec.expires.trim()) continue;
    if (spec.expires === 'never') {
      if (spec.kind !== 'kill') errors.push(`${at} expires 'never': only kill switches may, give it a date (YYYY-MM-DD).`);
      continue;
    }
    const end = dayOf(spec.expires);
    if (end === null) {
      errors.push(`${at} expires '${spec.expires}': write a date as YYYY-MM-DD (or 'never' for a kill switch).`);
      continue;
    }
    const past = Math.round((now - end) / DAY);
    if (past > GRACE_DAYS) errors.push(`${at} expired ${past} days ago (${spec.expires}): remove it (FLAGS.md §9) or extend 'expires' with its owner (${spec.owner}).`);
    else if (past > 0) warnings.push(`${at} expired ${past} day(s) ago (${spec.expires}); the deploy fails in ${GRACE_DAYS - past + 1} day(s): remove it or extend 'expires'.`);
    else if (past >= -GRACE_DAYS) warnings.push(`${at} expires in ${-past} day(s) (${spec.expires}): plan its removal.`);
  }
  return { errors, warnings };
}

/** `source` with comments blanked out (same length, newlines kept, so offsets still give line numbers). */
// shortcut: a `/*` or `//` inside a string or regex may blank too much; fine for this code base, use a TS parser if it bites.
const blankComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\/|(^|[^:\\'"`\w])(\/\/.*)$/gm, (m, pre, line) =>
    line !== undefined ? pre + ' '.repeat(line.length) : m.replace(/[^\n]/g, ' '));

/** Every flag read in `source`: `{ fn, key, line }`, `key` null when the argument is not a string literal. */
export function readsIn(source) {
  const text = blankComments(source);
  const reads = [];
  const call = new RegExp(`\\b(${Object.keys(READERS).join('|')})\\s*\\(`, 'g');
  for (let m; (m = call.exec(text)); ) {
    if (/function\s*$/.test(text.slice(Math.max(0, m.index - 20), m.index))) continue; // the definition
    const args = [];
    let depth = 1;
    let start = call.lastIndex;
    let i = start;
    for (; i < text.length && depth > 0; i++) {
      const c = text[i];
      if (c === "'" || c === '"' || c === '`') {
        for (i++; i < text.length && text[i] !== c; i++) if (text[i] === '\\') i++;
      } else if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) depth--;
      if ((depth === 1 && c === ',') || depth === 0) {
        args.push(text.slice(start, i).trim());
        start = i + 1;
      }
    }
    const arg = args[READERS[m[1]]] ?? '';
    const literal = /^(['"`])([^'"`$\\]*)\1$/.exec(arg);
    reads.push({ fn: m[1], key: literal ? literal[2] : null, line: text.slice(0, m.index).split('\n').length });
  }
  return reads;
}

/** Reads against the registry. `reads`: `{ file, fn, key, line }`. */
export function readProblems(flags, retired, reads) {
  const errors = [];
  for (const r of reads) {
    const at = `${r.file}:${r.line}: ${r.fn}`;
    if (r.key === null) {
      if (!DEFINERS.includes(r.file)) errors.push(`${at} reads a flag through a variable, which cannot be checked: pass the key as a string literal.`);
    } else if (retired.includes(r.key)) errors.push(`${at}('${r.key}') reads a retired flag: remove the read (retired keys are never used again).`);
    else if (!Object.hasOwn(flags, r.key)) errors.push(`${at}('${r.key}') reads a key that is not in FLAGS: fix the typo or add it to convex/lib/flags.ts.`);
  }
  const read = new Set(reads.map((r) => r.key));
  for (const key of Object.keys(flags)) {
    if (!read.has(key)) errors.push(`convex/lib/flags.ts: flag '${key}' is never read: read it with useFlag/useVariant/flagOn/variantOf, or remove it and add it to RETIRED.`);
  }
  return errors;
}

/** The registry against the last deploy's keys and kinds (`{ key: kind }`). */
export function baselineProblems(baseline, flags, retired) {
  const errors = [];
  for (const [key, kind] of Object.entries(baseline)) {
    if (Object.hasOwn(flags, key)) {
      if (flags[key].kind !== kind) errors.push(`convex/lib/flags.ts: flag '${key}' was a ${kind} flag and is now ${flags[key].kind}: builds out there read it as ${kind}; keep the kind, or retire the key and add a new one.`);
    } else if (!retired.includes(key)) {
      errors.push(`convex/lib/flags.ts: flag '${key}' is gone but not in RETIRED: builds out there still read it; add it to RETIRED (never rename a key).`);
    }
  }
  return errors;
}

/** Registry keys the baseline lacks: unguarded until saved, so a later removal would pass. */
export const unsavedProblems = (baseline, flags) =>
  Object.keys(flags)
    .filter((key) => !Object.hasOwn(baseline, key))
    .map((key) => `convex/flags-baseline.json: flag '${key}' is not in the baseline: run npm run flags:save and commit the baseline.`);

/** The baseline the current registry saves: sorted keys with their kind. */
export const baselineOf = (flags) => Object.fromEntries(Object.keys(flags).sort().map((k) => [k, flags[k].kind]));

/** .ts/.tsx under src/ and convex/, without tests, convex/_generated and node_modules. Paths relative to the root, with '/'. */
function sourceFiles() {
  return ['src', 'convex'].flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true })
      .map((f) => `${dir}/${f.replaceAll('\\', '/')}`)
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f) && !f.startsWith('convex/_generated/') && !f.includes('node_modules/')),
  );
}

async function main() {
  const { FLAGS, RETIRED } = await import('../convex/lib/flags.ts');
  const today = new Date().toISOString().slice(0, 10);
  const reads = sourceFiles().flatMap((file) => readsIn(readFileSync(join(root, file), 'utf8')).map((r) => ({ ...r, file })));
  const save = process.argv.includes('--save');
  let baseline = {};
  try {
    baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const { errors, warnings } = registryProblems(FLAGS, RETIRED, today);
  errors.push(...readProblems(FLAGS, RETIRED, reads), ...baselineProblems(baseline, FLAGS, RETIRED));
  if (!save) errors.push(...unsavedProblems(baseline, FLAGS));
  for (const line of warnings) console.log(`  warn: ${line}`);
  for (const line of errors) console.error(`  ${line}`);
  const count = Object.keys(FLAGS).length;
  if (errors.length) {
    console.error(`flags-check: ${errors.length} problem(s) with ${count} flag(s), see above (docs/tech/FLAGS.md §9).`);
    process.exit(1);
  }
  if (save) {
    writeFileSync(baselinePath, JSON.stringify(baselineOf(FLAGS), null, 2) + '\n');
    console.log(`flags-check: saved ${count} flag(s) to ${relative(process.cwd(), baselinePath)}`);
    return;
  }
  console.log(`flags-check: ok, ${count} flag(s), ${reads.length} read(s)`);
}

// realpath: from a symlinked checkout argv[1] keeps the link while import.meta.url is resolved.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
