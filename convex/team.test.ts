/// <reference types="node" />
// Run: node --test convex/team.test.ts
// Who may get at a Place: an admin gives it to another account (adminContent.assignPlace) or moves a member's seat to the
// account they can open (team.adminInvite, acceptInvite). Both run as they are against a small database in memory: a
// slip here locks an owner out or lets a stranger in, and nobody would notice before it hurts.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build } from 'esbuild';

const DAY = 86_400_000;
Object.assign(process.env, { SITE_URL: 'https://mitda.de', RESEND_API_KEY: 'k', AUTH_EMAIL_FROM: 'x@mitda.de' });
const dir = mkdtempSync(join(tmpdir(), 'team-'));
after(() => rmSync(dir, { recursive: true, force: true }));

await build({
  stdin: {
    contents: "export { acceptInvite, adminAdd, adminInvite, invite } from './team'; export { assignPlace } from './adminContent';",
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
    loader: 'ts',
  },
  outfile: join(dir, 'team.mjs'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'error',
  loader: { '.wasm': 'empty', '.ttf': 'empty' },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      name: 'signed-in',
      setup(b) {
        b.onResolve({ filter: /^@convex-dev\/auth\/server$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const getAuthUserId = async (ctx) => ctx.me ?? null;' }));
      },
    },
  ],
});
type Row = Record<string, any>;
const fns: Record<string, { _handler: (ctx: Row, args: Row) => Promise<any> }> = await import(pathToFileURL(join(dir, 'team.mjs')).href);

function world() {
  const tables: Record<string, Row[]> = {};
  const of = (t: string) => (tables[t] ??= []);
  let n = 0;
  const find = (id: string) => of(id.split(':')[0]).find((r) => r._id === id);
  const db = {
    query: (t: string) => {
      let rows = [...of(t)];
      const q: Row = { eq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] === v)), q) };
      const self: Row = {
        withIndex: (_: string, f?: (q: Row) => unknown) => (f?.(q), self),
        order: () => self,
        take: async (k: number) => rows.slice(0, k),
        collect: async () => rows,
        first: async () => rows[0] ?? null,
        unique: async () => rows[0] ?? null,
      };
      return self;
    },
    get: async (id: string) => find(id) ?? null,
    insert: async (t: string, doc: Row) => {
      const _id = `${t}:${++n}`;
      of(t).push({ _id, _creationTime: Date.now(), ...doc });
      return _id;
    },
    patch: async (id: string, p: Row) => void Object.assign(find(id)!, p),
    delete: async (id: string) => void of(id.split(':')[0]).splice(of(id.split(':')[0]).indexOf(find(id)!), 1),
  };
  const mails: string[] = [];
  const scheduler = { runAfter: async (_: number, __: unknown, args: Row) => void (args.to && mails.push(args.to[0])) };
  const call = (me: string, name: string, args: Row) => fns[name]._handler({ db, scheduler, me, runQuery: async () => null, runMutation: async () => null }, args);
  return { db, of, mails, call };
}
const refused = (p: Promise<unknown>, code: string) => assert.rejects(p, (e: Row) => (assert.equal(e.data, code), true));

async function setup() {
  const w = world();
  const cityId = await w.db.insert('cities', { slug: 'x' });
  const user = (name: string, more: Row = {}) => w.db.insert('users', { name, ...more });
  const account = (name: string, more: Row = {}) => w.db.insert('organizers', { name, cityId, status: 'active', approvedCount: 0, ...more });
  const admin = await user('Admin', { isAdmin: true });
  const old = await user('Mia');
  await w.db.insert('signIns', { userId: old, method: 'google', email: 'mia@gmail.com' });
  const a = await account('A');
  const b = await account('B');
  const seat = await w.db.insert('memberships', { userId: old, organizerId: a, role: 'owner' });
  const team = () => w.of('memberships').filter((m) => m.organizerId === a).map((m) => [m.userId, m.role]);
  return { ...w, cityId, user, account, admin, old, a, b, seat, team };
}

test('assignPlace: what the account before posted there goes along, what others posted stays theirs', async () => {
  const s = await setup();
  const other = await s.account('Other');
  const placeId = await s.db.insert('places', { cityId: s.cityId, name: 'Bar', organizerId: s.a });
  const elsewhere = await s.db.insert('places', { cityId: s.cityId, name: 'Club', organizerId: s.a });
  const event = (organizerId: string | undefined, at = placeId, startsAt = Date.now() + DAY) => s.db.insert('events', { placeId: at, organizerId, startsAt });
  const [mine, nobodys, guest, away] = [await event(s.a), await event(undefined), await event(other), await event(s.a, elsewhere)];
  const giveaway = await s.db.insert('giveaways', { eventId: mine, organizerId: s.a, status: 'open' });
  const series = await s.db.insert('eventSeries', { placeId, organizerId: s.a });
  await s.call(s.admin, 'assignPlace', { placeId, organizerId: s.b });
  const owner = async (id: string) => (await s.db.get(id))!.organizerId;
  assert.deepEqual(await Promise.all([placeId, mine, nobodys, giveaway, series].map(owner)), Array(5).fill(s.b));
  assert.deepEqual(await Promise.all([elsewhere, guest, away].map(owner)), [s.a, other, s.a]);
  // Both accounts have it in their history.
  assert.deepEqual(s.of('auditLog').map((r) => r.organizerId).sort(), [s.a, s.b].sort());

  // Back to the editorial, which is made when there is none.
  await s.call(s.admin, 'assignPlace', { placeId, organizerId: null });
  assert.equal((await s.db.get(await owner(placeId)))!.isHouse, true);
  assert.equal(await owner(mine), await owner(placeId));
});

test('assignPlace: admins only, never to a suspended account or one of another region', async () => {
  const s = await setup();
  const placeId = await s.db.insert('places', { cityId: s.cityId, name: 'Bar' });
  await refused(s.call(s.old, 'assignPlace', { placeId, organizerId: s.a }), 'forbidden');
  await refused(s.call(s.admin, 'assignPlace', { placeId, organizerId: await s.account('S', { status: 'suspended' }) }), 'bad status');
  await refused(s.call(s.admin, 'assignPlace', { placeId, organizerId: await s.account('F', { cityId: 'cities:99' }) }), 'bad place');
});

test('a moved seat: the new account gets the role, the old one is out, its address was told, the link is spent', async () => {
  const s = await setup();
  const fresh = await s.user('Mia neu');
  const { token } = await s.call(s.admin, 'adminInvite', { organizerId: s.a, role: 'staff', email: 'neu@bar.de', replaces: s.seat });
  assert.deepEqual(s.mails, ['neu@bar.de', 'mia@gmail.com']);
  assert.deepEqual(s.team(), [[s.old, 'owner']]); // nothing moves before it is accepted
  // Opened by the account it moves away from: nothing to take, and the link still works for the right one.
  await s.call(s.old, 'acceptInvite', { token });
  assert.deepEqual(s.team(), [[s.old, 'owner']]);
  assert.equal((await s.call(fresh, 'invite', { token, now: Date.now() })).state, 'open');
  await s.call(fresh, 'acceptInvite', { token });
  assert.deepEqual(s.team(), [[fresh, 'owner']]);
  await refused(s.call(await s.user('Stranger'), 'acceptInvite', { token }), 'invite invalid');
});

test('a moved seat: onto somebody on the team already, and never after the member was removed', async () => {
  const s = await setup();
  const staff = await s.user('Jo');
  await s.call(s.admin, 'adminAdd', { organizerId: s.a, userId: staff, role: 'staff' });
  await refused(s.call(s.admin, 'adminAdd', { organizerId: s.a, userId: staff, role: 'owner' }), 'exists member');
  const move = async () => (await s.call(s.admin, 'adminInvite', { organizerId: s.a, role: 'owner', replaces: s.seat })).token;
  const [first, second] = [await move(), await move()];
  assert.equal((await s.call(staff, 'invite', { token: first, now: Date.now() })).state, 'open');
  await s.call(staff, 'acceptInvite', { token: first });
  assert.deepEqual(s.team(), [[staff, 'owner']]);
  const late = await s.user('Late');
  assert.equal((await s.call(late, 'invite', { token: second, now: Date.now() })).state, 'expired');
  await refused(s.call(late, 'acceptInvite', { token: second }), 'invite invalid');
  await refused(s.call(s.admin, 'adminInvite', { organizerId: s.b, role: 'owner', replaces: s.of('memberships')[0]._id }), 'no user');
  await refused(s.call(staff, 'adminInvite', { organizerId: s.a, role: 'owner' }), 'forbidden');
});
