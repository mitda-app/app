/// <reference types="node" />
// Run: node --test convex/giveaways.test.ts
// The functions of convex/giveaways.ts from entering to the door, run as they are against a small database in memory:
// the draw is random and runs by itself at a set minute, so nobody would see it go wrong until people had lost.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build } from 'esbuild';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const dir = mkdtempSync(join(tmpdir(), 'giveaways-'));
after(() => rmSync(dir, { recursive: true, force: true }));

await build({
  entryPoints: [fileURLToPath(new URL('./giveaways.ts', import.meta.url))],
  outfile: join(dir, 'giveaways.mjs'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'error',
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      name: 'stubs',
      setup(b) {
        // Who is signed in is the test's word; the flag is on; an event's card is another file's business.
        const stubs: Record<string, string> = {
          '@convex-dev/auth/server': 'export const getAuthUserId = async (ctx) => ctx.me ?? null;',
          './flags': 'export const flagOn = async () => true;',
          './feed': 'export const eventCard = async (ctx, event) => ({ _id: event._id, title: event.title, startsAt: event.startsAt });',
        };
        b.onResolve({ filter: /.*/ }, (a) => (a.path in stubs && (a.path[0] === '@' || a.importer.endsWith('giveaways.ts')) ? { path: a.path, namespace: 'stub' } : undefined));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: stubs[a.path] }));
      },
    },
  ],
});
process.env.IP_HASH_SALT = 'test';
const fns = await import(pathToFileURL(join(dir, 'giveaways.mjs')).href);

type Row = Record<string, any>;
/** Tables as arrays; an index is a filter, in insertion order. */
function world() {
  const tables: Record<string, Row[]> = {};
  const pushes: { key: string; userIds: string[]; url: string; args: Row }[] = [];
  let id = 0;
  const of = (t: string) => (tables[t] ??= []);
  const find = (x: string) => of(String(x).split(':')[0]).find((r) => r._id === x) ?? null;
  const query = (t: string) => {
    let rows = [...of(t)];
    const self: Row = {
      withIndex: (_: string, f?: (q: Row) => unknown) => {
        const cmp = (test: (a: any, b: any) => boolean) => (field: string, value: unknown) => ((rows = rows.filter((r) => test(r[field], value))), q);
        const q: Row = { eq: cmp((a, b) => a === b), gt: cmp((a, b) => a > b), gte: cmp((a, b) => a >= b), lt: cmp((a, b) => a < b), lte: cmp((a, b) => a <= b) };
        f?.(q);
        return self;
      },
      order: (o: string) => (o === 'desc' && rows.reverse(), self),
      take: async (n: number) => rows.slice(0, n).map((r) => ({ ...r })),
      first: async () => (rows[0] ? { ...rows[0] } : null),
      unique: async () => (assert.ok(rows.length < 2), rows[0] ? { ...rows[0] } : null),
    };
    return self;
  };
  const db = {
    query,
    get: async (x: string) => (x ? (find(x) ? { ...find(x) } : null) : null),
    insert: async (t: string, doc: Row) => {
      const row = { _id: `${t}:${++id}`, _creationTime: Date.now(), ...doc };
      of(t).push(row);
      return row._id;
    },
    patch: async (x: string, p: Row) => void Object.assign(find(x)!, p),
    delete: async (x: string) => void of(x.split(':')[0]).splice(of(x.split(':')[0]).indexOf(find(x)!), 1),
    normalizeId: (t: string, x: string) => (x.startsWith(`${t}:`) ? x : null),
  };
  const later: { name: string; args: Row }[] = [];
  const scheduler = {
    runAfter: async (_: number, ref: Row, args: Row) => {
      const name = String(ref[Symbol.for('functionName') as any] ?? '');
      if (args.key) pushes.push(args as any);
      else later.push({ name, args });
    },
  };
  const as = (me: string | null) => ({ db, scheduler, me, auth: { getUserIdentity: async () => null }, runQuery: async () => null });
  const call = (me: string | null, name: string, args: Row = {}) => fns[name]._handler(as(me), args);
  return { db, tables, pushes, later, call, of };
}

const refused = (p: Promise<unknown>, code: string) => assert.rejects(p, (e: Row) => (assert.equal(e.data, code), true));

/** A venue with an event in three days and its giveaway, drawn in a day. */
async function setup(over: Row = {}, trust = 'partner', rules = true) {
  const w = world();
  const now = Date.now();
  const cityId = await w.db.insert('cities', { slug: 'x', timezone: 'Europe/Berlin' });
  const organizerId = await w.db.insert('organizers', { name: 'Club Kessel', status: 'active', cityId, trust, terms: { version: '2099-01-01', at: 0 } });
  const boss = await w.db.insert('users', { name: 'Bo Chef', birthYear: 1990, birthMonth: 1 });
  await w.db.insert('memberships', { userId: boss, organizerId, role: 'owner' });
  if (rules) await w.db.insert('legalTexts', { doc: 'giveaways', status: 'published', version: '2027-01-01' });
  const eventId = await w.db.insert('events', { title: 'Nachtschicht', cityId, organizerId, status: 'published', startsAt: now + 3 * DAY });
  const giveaway = { prize: 'Tickets', count: 5, maxGroup: 5, ageMin: 18, drawAt: now + DAY + HOUR, ...over };
  await w.call(boss, 'create', { organizerId, eventId, giveaway });
  const person = (name: string, birthYear = 2000) => w.db.insert('users', { name, birthYear, birthMonth: 1 });
  const g = () => w.of('giveaways').at(-1)!;
  const enter = (u: string) => w.call(u, 'enter', { giveawayId: g()._id, deviceId: `phone of ${u}` });
  const join = (u: string, token: string) => w.call(u, 'join', { token, deviceId: `phone of ${u}` });
  /** The clock can't be moved, so the deadline is. */
  const due = async () => {
    await w.db.patch(g()._id, { nextAt: 1, ...(g().confirmBy && { confirmBy: 1 }) });
    await w.call(null, 'tick');
  };
  return { ...w, boss, organizerId, eventId, person, g, enter, join, due };
}

test('from entering to the door: a group wins together, who stays silent makes room, the next moves up', async () => {
  const s = await setup({ count: 3, maxGroup: 3 });
  assert.deepEqual(s.of('events')[0].giveaway, { prize: 'Tickets', count: 3, drawAt: s.g().drawAt });
  // Only groups of three: exactly one can win, the other waits.
  const groups: string[][] = [];
  for (const n of ['A', 'B']) {
    const people = await Promise.all([1, 2, 3].map((i) => s.person(`${n}${i} Muster`)));
    const token = await s.enter(people[0]);
    for (const p of people.slice(1)) await s.join(p, token);
    groups.push(people);
  }
  await refused(s.join(await s.person('Late'), (await s.call(groups[0][0], 'mine'))[0].entry.token), 'group full');

  await s.due();
  assert.equal(s.g().status, 'drawn');
  assert.equal(s.of('events')[0].giveaway, undefined);
  assert.equal(s.of('giveawayDraws')[0].order.length, 2);
  const outcome = async (u: string) => (await s.call(u, 'mine'))[0].entry.outcome;
  const won = (await outcome(groups[0][0])) === 'won' ? groups[0] : groups[1];
  const other = won === groups[0] ? groups[1] : groups[0];
  assert.equal(await outcome(other[0]), 'waiting');
  assert.deepEqual(s.pushes.at(-1)!.userIds.sort(), [...won].sort());
  assert.equal(s.pushes.at(-1)!.key, 'giveaway.won');

  // One of three says yes: too few, all three tickets move on.
  await s.call(won[0], 'answer', { giveawayId: s.g()._id, yes: true });
  await s.due();
  assert.equal(await outcome(won[0]), 'gone');
  assert.equal(await outcome(other[0]), 'won');

  // Two of three say yes: they keep two; the third is free, and nobody is left who fits.
  for (const u of other.slice(0, 2)) await s.call(u, 'answer', { giveawayId: s.g()._id, yes: true });
  await s.due();
  assert.deepEqual([await outcome(other[0]), await outcome(other[2])], ['coming', 'gone']);
  const door = await s.call(s.boss, 'door', { organizerId: s.organizerId, eventId: s.eventId });
  assert.deepEqual(door.groups.map((x: Row) => x.people.map((p: Row) => p.name).sort()), [[`${other === groups[0] ? 'A' : 'B'}1 Muster`, `${other === groups[0] ? 'A' : 'B'}2 Muster`]]);
  const memberId = door.groups[0].people[0]._id;
  await s.call(s.boss, 'letIn', { memberId, arrived: true });
  assert.ok(s.of('giveawayMembers').find((m) => m._id === memberId)!.arrivedAt);
  await refused(s.call(won[0], 'letIn', { memberId, arrived: true }), 'forbidden');
});

test('never more given out than there is, and everything while somebody fits', async () => {
  for (let run = 0; run < 25; run++) {
    const s = await setup({ count: 7, maxGroup: 5 });
    for (const size of [1, 1, 1, 1, 2, 2, 3, 5]) {
      const people = await Promise.all(Array.from({ length: size }, (_, i) => s.person(`P${i}`)));
      const token = await s.enter(people[0]);
      for (const p of people.slice(1)) await s.join(p, token);
    }
    const winners = () => s.of('giveawayMembers').filter((m) => ['won', 'set'].includes(s.of('giveawayEntries').find((e) => e._id === m.entryId)!.state) && m.answer !== 'no');
    const fair = () => {
      const free = 7 - winners().length;
      const waiting = s.of('giveawayEntries').filter((e) => e.state === 'in').map((e) => s.of('giveawayMembers').filter((m) => m.entryId === e._id).length);
      assert.ok(free >= 0 && waiting.every((size) => size > free), `${free} free, waiting: ${waiting}`);
    };
    await s.due();
    fair();
    // Everybody comes but one, who takes their yes back: the place goes to somebody who waits alone.
    for (const m of winners()) await s.call(m.userId, 'answer', { giveawayId: s.g()._id, yes: true });
    await s.due();
    assert.equal(s.g().confirmBy, undefined);
    await s.call(winners()[0].userId, 'answer', { giveawayId: s.g()._id, yes: false });
    await s.due();
    fair();
  }
});

test('one entry per person and phone, the team stays out, and the age holds', async () => {
  const s = await setup();
  const [lena, max, kid, nobody] = [await s.person('Lena'), await s.person('Max'), await s.person('Kim', new Date().getUTCFullYear() - 16), await s.db.insert('users', { name: 'Unbekannt' })];
  const token = await s.enter(lena);
  assert.equal(await s.enter(lena), token);
  await refused(s.enter(kid), 'age');
  await refused(s.enter(nobody), 'no age');
  await refused(s.enter(s.boss), 'own team');
  await refused(s.call(null, 'enter', { giveawayId: s.g()._id, deviceId: 'x' }), 'not signed in');
  await refused(s.call(max, 'enter', { giveawayId: s.g()._id, deviceId: `phone of ${lena}` }), 'device used');
  // Alone in it already: Max moves over to Lena, and his own entry is gone.
  await s.enter(max);
  await s.join(max, token);
  assert.equal(s.of('giveawayEntries').length, 1);
  assert.equal(s.of('giveawayMembers').length, 2);
  // Out of a group nobody is pulled by a link.
  const other = await s.enter(await s.person('Jule'));
  await refused(s.join(max, other), 'other group');
  // A stranger with the link reads first names, not what came of it.
  const seen = await s.call(null, 'page', { token });
  assert.deepEqual([seen.names.sort(), seen.entry, seen.mine], [['Lena', 'Max'], null, false]);
  await s.call(lena, 'leave', { giveawayId: s.g()._id });
  assert.deepEqual((await s.call(null, 'page', { token })).names, ['Max']);
});

test('a new venue cannot offer one, a trusted one waits for us; a cancelled event ends it; the venue cannot stop what people entered', async () => {
  await refused(setup({}, 'new'), 'bad status');
  await refused(setup({}, 'partner', false), 'bad status'); // the rules are not online
  const s = await setup({}, 'trusted');
  assert.equal(s.g().status, 'review');
  assert.equal(await s.call(null, 'forEvent', { eventId: s.eventId }), null);
  const admin = await s.db.insert('users', { name: 'Admin', isAdmin: true });
  await refused(s.call(s.boss, 'review', { id: s.g()._id, accept: true }), 'forbidden');
  await s.call(admin, 'review', { id: s.g()._id, accept: true });
  assert.equal(s.g().status, 'open');
  const lena = await s.person('Lena');
  await s.enter(lena);
  await refused(s.call(s.boss, 'stop', { giveawayId: s.g()._id }), 'has entries');
  await refused(s.call(s.boss, 'raise', { giveawayId: s.g()._id, count: 4 }), 'bad count');
  await s.call(s.boss, 'raise', { giveawayId: s.g()._id, count: 9 });
  assert.equal(s.of('events')[0].giveaway.count, 9);
  await s.db.patch(s.eventId, { status: 'cancelled' });
  await s.due();
  assert.equal(s.g().status, 'off');
  assert.equal(s.of('events')[0].giveaway, undefined);
});
