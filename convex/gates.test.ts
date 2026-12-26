/// <reference types="node" />
// Run: node --test convex/gates.test.ts
// The tripwire of docs/tech/SECURITY.md "Red team, blue team": every function a stranger can call either looks at who is
// calling or is on the list below on purpose. It reads the source: it proves that a check is there, not that it is the
// right one (that a venue's id is tied to the item, say, is for the review). Not seen: the HTTP routes (convex/http.ts)
// and the sign-in functions the auth library makes.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

/** Open to anyone, signed in or not; a rate limit (`caller`) is no gate. A new name here is a decision: what does a script with this get, and what stops it? */
const OPEN = new Set(
  `auth.signInWithEmailMagicLink cinema.asEvents enquiries.brand hype.seen outreach.opened outreach.answer plans.claim
  requests.more transit.way transit.home transit.search transit.here transit.leg transit.legOptions waitlist.join
  again.offer cinema.programme cinema.film cities.list compat.check devices.blocked drop.current email.redeemCode   gatherings.open guides.list guides.get guides.author guides.forItem
  homeReminders.stop homeReminders.attachLiveActivity homeReminders.get learn.current legal.page legal.newest
  links.forItem links.feed live.deals map.places map.place outreach.page places.count recap.partners requests.lookup requests.listing scans.resolve search.find
  search.ideas seo.sitemap surprise.horizon waitlist.confirm weather.tonight weather.day
  cinema.after campaigns.report email.codeLost mails.offState mails.setOff`.split(/\s+/),
);

type Fn = { id: string; name: string; kind?: string; body: string; imported: Map<string, string> };
const files = (dir: string) => readdirSync(new URL(dir, import.meta.url)).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => dir + f);

/** Every top-level function and const with its text, which ends where the next top-level statement begins. */
const fns: Fn[] = [...files('./'), ...files('./lib/')].flatMap((path) => {
  const file = path.replace(/^.*\/|\.tsx?$/g, '');
  const src = readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r/g, '');
  // Local name -> the name it is exported under (`gateManager as gate`).
  const imported = new Map([...src.matchAll(/^import \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(' as ')).map(([from, as = from]) => [as, from] as const)));
  return src.split(/^(?=(?:export |async |function |const |type |import |\/\*\*|\/\/))/m).flatMap((body) => {
    const m = /^(?:export )?(?:async )?(?:function|const) (\w+)(?: = (?:\w+\.)?(query|mutation|action|authMutation)\()?/.exec(body);
    return m ? [{ id: `${file}.${m[1]}`, name: m[1], kind: path.startsWith('./lib/') ? undefined : m[2], body, imported }] : [];
  });
});

const ids = new Set(fns.map((f) => f.id));
const byName = Map.groupBy(fns, (f) => f.name);

/** What a function calls, as ids: `internal.x.y`, a helper of its own file, else one it imports. */
const calls = (f: Fn) =>
  [...f.body.matchAll(/\b(?:internal|api)\.(\w+\.\w+)|(?<![.\w])(\w+)\(/g)].flatMap(([, ref, name]) => {
    if (ref) return [ref];
    const own = `${f.id.split('.')[0]}.${name}`;
    if (ids.has(own)) return [own];
    const from = f.imported.get(name);
    return from ? [from, ...(byName.get(from) ?? []).map((g) => g.id)] : [];
  });

/** The functions that reach one of `roots` (a library's function by its name, ours by id), through any helpers. */
function reaching(roots: string[], not?: string) {
  const found = new Set(roots);
  const pending = new Map(fns.map((f) => [f, calls(f).filter((id) => id !== f.id && id !== not && id !== not?.split('.')[1])]));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [f, uses] of pending) {
      if (!uses.some((u) => found.has(u))) continue;
      found.add(f.id);
      pending.delete(f);
      grew = true;
    }
  }
  return found;
}

const open = fns.filter((f) => f.kind);

test('every public function looks at its caller, or is open on purpose', () => {
  assert.ok(open.length > 400, `only ${open.length} public functions found: does the parser still fit the code?`);
  const gated = reaching(['getAuthUserId'], 'rateLimit.caller');
  assert.deepEqual(open.filter((f) => !gated.has(f.id) && !OPEN.has(f.id)).map((f) => f.id), []);
  assert.deepEqual([...OPEN].filter((id) => !open.some((f) => f.id === id)), [], 'gone from the code: take it off the list');
});

test('admin functions ask for an admin', () => {
  const admin = reaching(['access.requireAdmin']);
  const missing = open.filter((f) => (/^admin/.test(f.id) || /^admin[A-Z]/.test(f.name)) && !admin.has(f.id));
  assert.deepEqual(missing.map((f) => f.id), []);
});

test('nobody reads the account out of the token: its subject is the session', () => {
  assert.deepEqual(fns.filter((f) => /\.subject\.split|getUserIdentity\(/.test(f.body)).map((f) => f.id), []);
});

test('a file that imports from Node says "use node" itself: each is bundled on its own, its caller does not count', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const bare = [...files('./'), ...files('./lib/')].filter((path) => /^import .* from 'node:/m.test(read(path)) && !/^['"]use node['"]/.test(read(path)));
  assert.deepEqual(bare, []);
});
