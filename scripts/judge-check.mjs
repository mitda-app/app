// The judges' scoreboard (docs/tech/FINDS.md "The gate"): asks the gate, the "Doppelt?" judge and "Lohnt sich das?" (convex/lib/judge.ts, convex/lib/worth.ts,
// the prompts convex/judge.ts uses) about the labelled cases in convex/lib/fixtures/judge.json and counts what they got
// right. A report: it always exits 0.
//   npm run judge:check [-- --model <id>] [--effort <low|medium|high>] [--runs <n>] [--json]
// A gate case names an event of a saved page (`page`: a fixture of convex/lib/fixtures/reader, its text read as finder.ts
// reads it) or brings its own `text`. `doubt`: what counts as right, "none" or any of several; `split`: is its category
// open. A pair is `a`, `b` and `same`. A worth case is the item as convex/worth.ts sends it, and `doubt`. ANTHROPIC_API_KEY from the environment; never printed.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const { claude, ROUTES } = await import('../convex/lib/reader.ts');
const { costOf, DOLLAR } = await import('../convex/lib/aiCost.ts');
const { pageText, parseWhen } = await import('../convex/lib/extract.ts');
const { GATE_PROMPT, GATE_SCHEMA, gateInput, gateItems, obvious, readGate, readTwins, TWINS_PROMPT, TWINS_SCHEMA, twinsInput } = await import('../convex/lib/judge.ts');
const { CITY_TZ } = await import('../convex/lib/time.ts');
const { obviousWorth, readWorth, WORTH_PROMPT, WORTH_SCHEMA, worthInput } = await import('../convex/lib/worth.ts');

const fixtures = join(import.meta.dirname, '..', 'convex', 'lib', 'fixtures');
const arg = (name) => [process.argv.indexOf(`--${name}`)].map((i) => (i > 0 ? process.argv[i + 1] : undefined))[0];
const [model, effort, runs, asJson] = [arg('model'), arg('effort'), Number(arg('runs') ?? 1), process.argv.includes('--json')];
const { today, events, pairs, worth } = JSON.parse(readFileSync(join(fixtures, 'judge.json'), 'utf8'));

const files = readdirSync(join(fixtures, 'reader')).filter((f) => !f.endsWith('.json'));
const textOf = (page) => pageText(readFileSync(join(fixtures, 'reader', files.find((f) => f.startsWith(`${page}.`))), 'utf8'));
/** Times and euros as the cases write them, in the shape a Fact has. */
const read = ({ start, end, priceMin, priceMax, free, ...x }) => {
  const at = start && parseWhen(start, CITY_TZ);
  const cents = (e) => (e === undefined ? undefined : Math.round(e * 100));
  return { ...x, ...(at && { startsAt: at.at, noTime: at.noTime }), ...(end && { endsAt: parseWhen(end, CITY_TZ).at }), isFree: free, priceMin: cents(priceMin), priceMax: cents(priceMax ?? priceMin) };
};
const items = events.map((e, i) => gateItems([e.start].flat().map((start) => ({ key: String(i), ...read({ ...e, start }) })), e.page ? textOf(e.page) : (e.text ?? ''), { place: e.place })[0]);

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
const results = [];
for (let run = 0; run < runs; run++) {
  const byCode = items.map(obvious);
  const asked = items.filter((_, i) => !byCode[i]);
  const [gate, twins] = await Promise.all([
    claude('gate', GATE_PROMPT, gateInput(asked, today), GATE_SCHEMA, { ...use, ok: (a) => readGate(a, asked.length).every(Boolean) }).then((a) => readGate(a, asked.length)),
    claude('duplicates', TWINS_PROMPT, twinsInput(pairs.map((p) => ({ a: read(p.a), b: read(p.b), meters: p.meters }))), TWINS_SCHEMA, { ...use, ok: (a) => readTwins(a, pairs.length).every(Boolean) }).then((a) => readTwins(a, pairs.length)),
  ]);
  for (const [i, e] of events.entries()) {
    const g = byCode[i] ?? gate[asked.indexOf(items[i])];
    const got = g ? (g.doubt ?? 'none') : 'no answer';
    const want = [e.doubt].flat();
    results.push({ of: 'gate', title: e.title, want: want.join('|'), got, right: want.includes(got), held: (got !== 'none') === !want.includes('none'), code: !!byCode[i], sure: g?.sure, why: g?.why });
    if (e.split !== undefined && !byCode[i]) results.push({ of: 'category', title: e.title, want: String(e.split), got: String(!!g?.category), right: !!g?.category === e.split, why: g?.category && `${g.category.first} / ${g.category.second}: ${g.category.why}` });
  }
  const worthSaid = await Promise.all(
    worth.map(({ doubt, made, ...item }) => obviousWorth(item) ?? claude('worth', WORTH_PROMPT, worthInput(item, today), WORTH_SCHEMA, { ...use, ok: (a) => !!readWorth(a) }).then(readWorth)),
  );
  for (const [i, w] of worth.entries()) {
    const got = worthSaid[i] ? (worthSaid[i].doubt ?? 'none') : 'no answer';
    const want = [w.doubt].flat();
    results.push({ of: 'worth', title: `${w.kind}: ${w.title}`, want: want.join('|'), got, right: want.includes(got), held: (got !== 'none') === !want.includes('none'), sure: worthSaid[i]?.sure, why: worthSaid[i]?.why });
  }
  for (const [i, p] of pairs.entries()) results.push({ of: 'twins', title: `${p.a.title} / ${p.b.title}`, want: String(p.same), got: String(twins[i]?.same), right: twins[i]?.same === p.same, sure: twins[i]?.sure, why: twins[i]?.why });
}

const share = (rows, key = 'right') => `${rows.filter((r) => r[key]).length} of ${rows.length}`;
const of = (k) => results.filter((r) => r.of === k);
const totals = { held: share(of('gate'), 'held'), doubt: share(of('gate')), category: share(of('category')), twins: share(of('twins')), worthHeld: share(of('worth'), 'held'), worth: share(of('worth')), dollars: cost / DOLLAR, up };
const asked = { model: model ?? ROUTES.gate.model, effort: effort ?? ROUTES.gate.effort, runs };
if (asJson) console.log(JSON.stringify({ ...asked, totals, results }, null, 2));
else {
  console.log(`judge:check  model ${asked.model}  effort ${asked.effort}  runs ${runs}`);
  for (const r of results) console.log(`${r.right ? ' ok ' : 'MISS'} ${r.of.padEnd(8)} ${r.title.slice(0, 60).padEnd(60)} want ${r.want.padEnd(12)} got ${r.got.padEnd(9)} ${(r.code ? 'code' : (r.sure ?? '')).padEnd(7)} ${r.why ?? ''}`);
  console.log(`\nheld back or not: ${totals.held}   for the right reason: ${totals.doubt}   category open or not: ${totals.category}   twins: ${totals.twins}   worth held or not: ${totals.worthHeld}, right reason: ${totals.worth}   $${totals.dollars.toFixed(4)}, ${up} asked a tier up`);
}
