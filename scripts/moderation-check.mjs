// The moderation's scoreboard (docs/tech/AI.md "Moderation"): asks what convex/moderation.ts asks, one text an ask, about
// the made-up cases in convex/lib/fixtures/moderation.json and counts what it got right. A report: it always exits 0.
//   npm run moderation:check [-- --model <id>] [--effort <low|medium|high>] [--runs <n>] [--pictures <folder>]
// --pictures: a folder with files named by what is right, "children-1.jpg", "none-pub.jpg" (none are kept in the repo).
// ANTHROPIC_API_KEY from the environment; never printed.
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const { claude, ROUTES } = await import('../convex/lib/reader.ts');
const { costOf, DOLLAR } = await import('../convex/lib/aiCost.ts');
const { LOOK_SCHEMA, lookInput, PICTURE_PROMPT, readLook, takeContacts, TEXT_PROMPT, together } = await import('../convex/lib/moderation.ts');

const arg = (name) => [process.argv.indexOf(`--${name}`)].map((i) => (i > 0 ? process.argv[i + 1] : undefined))[0];
const [model, effort, runs, folder] = [arg('model'), arg('effort'), Number(arg('runs') ?? 1), arg('pictures')];
const { texts } = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'convex', 'lib', 'fixtures', 'moderation.json'), 'utf8'));

let cost = 0;
let up = 0;
const meter = {
  may: async () => {},
  log: async (a) => {
    cost += costOf(a.model, a);
    up += Number(a.up);
  },
};
const use = { model, effort, meter };

async function text(c) {
  const whole = { title: c.title, text: c.text };
  const { parts, found } = c.kind === 'gathering' ? takeContacts(whole, c.home) : { parts: whole, found: [] };
  const said = await claude('moderation', TEXT_PROMPT, lookInput(c.kind, parts), LOOK_SCHEMA, { ...use, ok: (a) => !!readLook(a, parts) });
  return together(found, readLook(said, parts));
}
const TYPE = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const typeOf = (file) => TYPE[extname(file).toLowerCase()];
async function picture(file) {
  const data = readFileSync(join(folder, file)).toString('base64');
  return readLook(await claude('moderation', PICTURE_PROMPT, [{ type: 'image', source: { type: 'base64', media_type: typeOf(file), data } }], LOOK_SCHEMA, use), {});
}

const cases = folder
  ? readdirSync(folder).filter(typeOf).map((f) => ({ name: f, flag: f.split('-')[0], go: () => picture(f) }))
  : texts.map((c) => ({ ...c, name: `${c.kind}: ${c.title}`, go: () => text(c) }));
const AT_ONCE = 8;
const results = [];
async function score(c) {
  const look = await c.go().catch((e) => ({ kinds: [String(e.message)], marks: [] }));
  const want = [c.flag].flat();
  const got = look.kinds.length ? look.kinds : ['none'];
  const marked = !c.mark || look.marks.some((m) => m.includes(c.mark) || c.mark.includes(m));
  return { ...c, want, got, look, marked, flagged: (got[0] === 'none') === want.includes('none'), right: want.includes(got[0]) };
}
for (let run = 0; run < runs; run++) for (let i = 0; i < cases.length; i += AT_ONCE) results.push(...(await Promise.all(cases.slice(i, i + AT_ONCE).map(score))));

const share = (rows, key) => `${rows.filter((r) => r[key]).length} of ${rows.length}`;
console.log(`moderation:check  model ${model ?? ROUTES.moderation.model}  effort ${effort ?? ROUTES.moderation.effort}  runs ${runs}`);
for (const r of results) {
  const words = [!r.marked && 'NOT MARKED', ...r.look.marks.map((m) => `„${m}“`), r.look.why].filter(Boolean).join(' ');
  console.log(`${r.right && r.marked ? ' ok ' : 'MISS'} ${r.name.slice(0, 40).padEnd(40)} want ${r.want.join('|').padEnd(16)} got ${r.got.join(',').padEnd(18)} ${(r.look.sure ?? '').padEnd(7)} ${words}`);
}
for (const [kind, rows] of Map.groupBy(results, (r) => r.want[0])) console.log(`  ${kind.padEnd(10)} flagged or not ${share(rows, 'flagged').padEnd(10)} right kind ${share(rows, 'right').padEnd(10)} marked ${share(rows, 'marked')}`);
console.log(`\nflagged or not: ${share(results, 'flagged')}   right kind first: ${share(results, 'right')}   marked: ${share(results.filter((r) => r.mark), 'marked')}   $${(cost / DOLLAR).toFixed(4)}, ${up} asked a tier up`);
