// The reader's scoreboard (docs/tech/FINDS.md): reads every saved page in convex/lib/fixtures/reader with
// convex/lib/reader.ts and counts what it got right against the events the page really lists. A report, never a gate.
//   npm run reader:check [-- --model <id>] [--effort <low|medium|high>] [--only <name>] [--jobs <n>] [--json]
// A fixture is <name>.html (or .ics) and <name>.json { url, fetchedAt, today, expected, truth? | labelled? }:
// - truth "structured": `expected` is what the page's JSON-LD / iCal / embedded data says. Scored twice: code on the
//   page as it is ("code"), and the model on the page with those blocks taken out ("text"). iCal: code only. A field
//   the structured data leaves out is not scored: the page may well show it.
// - labelled "claude": no structured data; `expected` was read off the page by hand (by Claude, not checked by a person).
// Both sides are cut to the window the reader keeps (6 h back, 42 days ahead of fetchedAt). `ignore`: titles not scored
// either way, where whether it is an event at all is unclear (an exhibition listed day by day); `note` says why.
// ANTHROPIC_API_KEY from the environment, else from the deployment (`npx convex env get`); never printed.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const root = join(import.meta.dirname, '..');
const dir = join(root, 'convex', 'lib', 'fixtures', 'reader');
// Strict: an option it does not know (--help) stops here, before a run that costs money.
const text = { type: 'string' };
const { model, effort, only, jobs: atOnce, json: asJson } = parseArgs({ options: { model: text, effort: text, only: text, jobs: text, json: { type: 'boolean' } } }).values;
const JOBS = Number(atOnce ?? 4); // reads at a time: fewer for a model with a low per-minute limit

if (!process.env.ANTHROPIC_API_KEY) {
  try {
    process.env.ANTHROPIC_API_KEY = execSync('npx convex env get ANTHROPIC_API_KEY', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    // no key: the fixtures that need the model report `no key`
  }
}
// After the key: env.ts reads it when it loads.
const { readPage, ROUTES } = await import('../convex/lib/reader.ts');
const { parseWhen, uniqueFacts } = await import('../convex/lib/extract.ts');
const { titleAlike } = await import('../convex/lib/match.ts');
const { fold } = await import('../convex/lib/search.ts');
const { CITY_TZ, DAY, HOUR, localDate, wallClock } = await import('../convex/lib/time.ts');

const FIELDS = ['time', 'end', 'price', 'age', 'link', 'ticketUrl', 'image', 'cancelled'];
const pad = (n) => String(n).padStart(2, '0');
const local = (ms) => [wallClock(ms, CITY_TZ)].map((w) => `${w.y}-${pad(w.m)}-${pad(w.d)}T${pad(w.h)}:${pad(w.min)}`)[0];
const euros = (min, max) => `${min}-${max ?? min}`;

/** An event as the fixtures write it, in the shape a Fact has. */
function fromLabel(e) {
  const start = parseWhen(e.start, CITY_TZ);
  if (!start) throw new Error(`bad start ${e.start}`);
  return { ...e, startsAt: start.at, noTime: start.noTime };
}

/** The fields scored, each a comparable value or undefined (the page does not say). */
function fieldsOf(e, isLabel) {
  const price = isLabel
    ? e.free ? 'free' : e.priceMin !== undefined ? euros(e.priceMin, e.priceMax) : undefined
    : e.isFree ? 'free' : e.priceMin !== undefined ? euros(e.priceMin / 100, e.priceMax / 100) : undefined;
  return {
    time: e.noTime ? undefined : local(e.startsAt).slice(11),
    end: isLabel ? e.end : e.endsAt !== undefined ? local(e.endsAt) : undefined,
    price,
    age: e.ageMin,
    link: e.url,
    ticketUrl: e.ticketUrl,
    image: isLabel ? e.image || undefined : e.image ? true : undefined,
    cancelled: e.cancelled || undefined,
  };
}

const words = (s) => fold(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
/**
 * Found against expected: one found event per expected one, same day and titles alike (exact titles first), else the
 * same start and a word shared ("Bernsdorfer Wintermarkt" ~ "Wintermarkt Bernsdorf"). `extras`: count fields the
 * expected event leaves out; not against structured data, which often holds less than the page shows (a price).
 */
function score(expected, found, extras) {
  const left = [...found];
  const fields = Object.fromEntries(FIELDS.map((f) => [f, { right: 0, wrong: 0, missing: 0, extra: 0 }]));
  const missed = [];
  const notes = [];
  for (const e of expected) {
    const day = localDate(e.startsAt, CITY_TZ);
    // A show played twice a day: the nearer start is this one.
    const same = left.filter((f) => localDate(f.startsAt, CITY_TZ) === day).sort((a, b) => Math.abs(a.startsAt - e.startsAt) - Math.abs(b.startsAt - e.startsAt));
    const hit =
      same.find((f) => fold(f.title) === fold(e.title)) ??
      same.find((f) => titleAlike(f.title, e.title)) ??
      same.find((f) => f.startsAt === e.startsAt && words(f.title).some((w) => words(e.title).includes(w)));
    if (!hit) {
      missed.push(`${day} ${e.title}`);
      continue;
    }
    left.splice(left.indexOf(hit), 1);
    const [want, got] = [fieldsOf(e, true), fieldsOf(hit, false)];
    for (const f of FIELDS) {
      const [w, g] = [want[f], got[f]];
      const kind = w === undefined ? (g === undefined ? null : 'extra') : g === undefined ? 'missing' : w === g ? 'right' : 'wrong';
      if (!kind || (kind === 'extra' && !extras)) continue;
      fields[f][kind]++;
      if (kind !== 'right') notes.push(`${kind} ${f}: ${e.title} (${day}) want ${w ?? '-'} got ${g ?? '-'}`);
    }
  }
  const invented = left.map((f) => `${localDate(f.startsAt, CITY_TZ)} ${f.title}`);
  return { expected: expected.length, found: found.length, missed, invented, fields, notes };
}

/** One read of one page, scored. */
async function run(name, fx, body, mode) {
  const at = Date.parse(fx.fetchedAt);
  const ignored = (e) => (fx.ignore ?? []).some((t) => titleAlike(t, e.title));
  const kept = (e) => e.startsAt > at - 6 * HOUR && e.startsAt < at + 42 * DAY && !ignored(e); // the window as finder.ts `read` keeps it
  const expected = fx.expected.map(fromLabel).filter(kept);
  try {
    const page = mode === 'text' ? body.replace(/<script[^>]*type=["']?application\/(ld\+)?json["']?[^>]*>[\s\S]*?<\/script>/gi, '') : body;
    const start = Date.now();
    // shortcut: 5 min instead of the deployed 120 s, so a slow model is measured rather than cut off; `s` shows the cost.
    const r = await readPage(page, fx.url, { notes: fx.notes, skip: fx.skip, today: fx.today, model, effort, timeoutMs: 300_000 });
    const found = uniqueFacts(r.facts).filter((f) => kept(f) && f.title.length >= 2);
    // The model's own-words summaries (draft descriptions) are not scored, only counted and shown, for a person to judge.
    const summaries = found.filter((f) => f.description).map((f) => `${f.title}: ${f.description}`);
    return { name, mode, reader: r.reader, dropped: r.dropped, summaries, unbacked: (r.unbacked ?? []).map((u) => `${u.date} ${u.time ?? ''} ${u.title} | ${u.quote}`), s: Math.round((Date.now() - start) / 1000), ...score(expected, found, fx.truth !== 'structured') };
  } catch (e) {
    return { name, mode, error: String(e instanceof Error ? e.message : e), expected: expected.length };
  }
}

const jobs = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const name = file.slice(0, -5);
  if (only && name !== only) continue;
  const fx = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const page = readdirSync(dir).find((f) => f.startsWith(`${name}.`) && !f.endsWith('.json'));
  const body = readFileSync(join(dir, page), 'utf8');
  if (fx.truth === 'structured') {
    jobs.push(() => run(name, fx, body, 'code'));
    if (!page.endsWith('.ics')) jobs.push(() => run(name, fx, body, 'text'));
  } else jobs.push(() => run(name, fx, body, 'page'));
}
const results = [];
const pool = Array.from({ length: JOBS }, async () => {
  while (jobs.length) results.push(await jobs.shift()());
});
await Promise.all(pool);
results.sort((a, b) => a.name.localeCompare(b.name) || a.mode.localeCompare(b.mode));

const sum = (rows) => {
  const t = { expected: 0, found: 0, missed: 0, invented: 0, dropped: 0, errors: 0, s: 0, fields: Object.fromEntries(FIELDS.map((f) => [f, { right: 0, wrong: 0, missing: 0, extra: 0 }])) };
  for (const r of rows) {
    t.expected += r.expected;
    if (r.error) {
      t.errors++;
      t.missed += r.expected;
      continue;
    }
    t.found += r.found;
    t.missed += r.missed.length;
    t.invented += r.invented.length;
    t.dropped += r.dropped;
    t.s += r.s;
    for (const f of FIELDS) for (const k of ['right', 'wrong', 'missing', 'extra']) t.fields[f][k] += r.fields[f][k];
  }
  return t;
};
const model_ = model ?? ROUTES.listing.model;
const effort_ = effort ?? ROUTES.listing.effort;
const totals = { all: sum(results), model: sum(results.filter((r) => r.mode !== 'code')), code: sum(results.filter((r) => r.mode === 'code')) };

if (asJson) {
  console.log(JSON.stringify({ model: model_, effort: effort_, totals, results }, null, 2));
} else {
  const cell = (c) => `${c.right}/${c.wrong}/${c.missing}/${c.extra}`.padEnd(10);
  const line = (label, r) =>
    r.error
      ? `${label.padEnd(34)} error: ${r.error}`
      : `${label.padEnd(34)} ${String(r.expected).padStart(4)} ${String(r.found).padStart(5)} ${String(typeof r.missed === 'number' ? r.missed : r.missed.length).padStart(6)} ${String(typeof r.invented === 'number' ? r.invented : r.invented.length).padStart(8)} ${String(r.dropped).padStart(7)} ${String(r.s).padStart(4)}  ${FIELDS.map((f) => cell(r.fields[f])).join('')}`;
  console.log(`reader:check  model ${model_}  effort ${effort_}`);
  console.log(`fields: right/wrong/missing/extra (extra = said where the page says nothing)`);
  console.log(`${'fixture (mode)'.padEnd(34)} ${'exp'.padStart(4)} ${'found'.padStart(5)} ${'missed'.padStart(6)} ${'invented'.padStart(8)} ${'dropped'.padStart(7)} ${'s'.padStart(4)}  ${FIELDS.map((f) => f.padEnd(10)).join('')}`);
  for (const r of results) console.log(line(`${r.name} (${r.mode})`, r));
  console.log('');
  console.log(line('TOTAL model (text + page)', totals.model));
  console.log(line('TOTAL code', totals.code));
  console.log('');
  for (const r of results.filter((r) => !r.error && (r.missed.length || r.invented.length || r.notes.length || r.summaries.length))) {
    console.log(`${r.name} (${r.mode})  summaries ${r.summaries.length}/${r.found}`);
    for (const d of r.summaries.slice(0, 3)) console.log(`  summary   ${d}`);
    for (const m of r.missed) console.log(`  missed    ${m}`);
    for (const u of r.unbacked ?? []) console.log(`  dropped   ${u}`);
    for (const m of r.invented) console.log(`  invented  ${m}`);
    for (const n of r.notes) console.log(`  ${n}`);
  }
}
