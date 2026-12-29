/// <reference types="node" />
// Run: node --test convex/threads.test.ts
// Whose words a mail becomes and who gets our answers (inbound.ts, threads.ts), and what goes when a request goes
// (requests.ts): run as they are against a small database in memory.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getFunctionName } from 'convex/server';

import { bundle, world as database } from '../scripts/lib/convex-fake.mjs';

const HOUR = 3_600_000;
Object.assign(process.env, { SITE_URL: 'https://mitda.de', RESEND_API_KEY: 'k', AUTH_EMAIL_FROM: 'x@mitda.de', REPLY_DOMAIN: 'reply.mitda.de' });
type Row = Record<string, any>;
const fns: Row = await bundle(
  "export { cancel, forget } from './requests'; export { fanOut, sweepThread } from './threads'; export { file, retryStuck } from './inbound'; export { out } from './email'; export { hide } from './admin'; export { resolve } from './reports';",
);

function world(primary: Record<string, string> = {}) {
  const { db, of } = database();
  const files: string[] = [];
  const planned: { name: string; args: Row }[] = [];
  const ctx: Row = {
    db,
    storage: { delete: async (id: string) => void files.push(id) },
    runQuery: async (_: unknown, { userId }: Row) => primary[userId] ?? null, // the mail component: a sign-in link's address
    scheduler: { runAfter: async (_: number, ref: any, args: Row) => void planned.push({ name: getFunctionName(ref), args }) },
  };
  const call = (name: string, args: Row, me?: string) => fns[name]._handler({ ...ctx, me }, args);
  /** Runs what a call planned under `name`, also what that plans itself. */
  const run = async (name: string, fn: string) => {
    for (let job; (job = planned.findIndex((p) => p.name === name)) >= 0; ) await call(fn, planned.splice(job, 1)[0].args);
  };
  return { ctx, db, of, files, planned, call, run };
}
const thread = (more: Row) => ({ token: 'a'.repeat(32), lastAt: 0, lastFrom: 'venue', adminUnread: 1, venueUnread: 0, ...more });

test('a request taken back takes its conversation along, with files, mails and claims; a venue keeps its own', async () => {
  const w = world();
  const me = await w.db.insert('users', { name: 'Mia' });
  const request = (more: Row = {}) => w.db.insert('requests', { userId: me, status: 'pending', kind: 'join', ...more });
  const own = await request();
  const t = await w.db.insert('threads', thread({ requestId: own }));
  for (let i = 0; i < 101; i++) await w.db.insert('messages', { threadId: t, body: 'x', ...(i === 100 && { attachments: [{ storageId: 'f1' }] }) }); // more than one batch
  const mail = await w.db.insert('mails', { messageId: w.of('messages')[0]._id });
  await w.db.insert('mailOutbox', { mail });
  await w.db.insert('mails', { to: 'someone@else.org' });
  await w.db.insert('inboundMail', { threadId: t, status: 'posted' });
  for (const key of [`request:${own}`, `message:${t}`, 'message:other']) await w.db.insert('adminClaims', { key });
  await w.call('cancel', { requestId: own }, me);
  await w.run('threads:sweepThread', 'sweepThread');
  assert.deepEqual(['requests', 'threads', 'messages', 'inboundMail', 'mailOutbox'].map((x) => w.of(x).length), [0, 0, 0, 0, 0]);
  assert.deepEqual([w.files, w.of('mails').length, w.of('adminClaims').map((c) => c.key)], [['f1'], 1, ['message:other']]);

  // By the time it is forgotten, one is a venue's and one belongs to an address we write to: both stay.
  for (const more of [{ organizerId: 'organizers_1' }, { email: 'bar@example.org' }, {}]) {
    const id = await request({ userId: undefined, status: 'rejected' });
    await w.db.insert('messages', { threadId: await w.db.insert('threads', thread({ requestId: id, ...more })), body: 'x' });
    await w.call('forget', { id });
  }
  await w.run('threads:sweepThread', 'sweepThread');
  assert.deepEqual([w.of('requests').length, w.of('threads').map((x) => x.organizerId ?? x.email), w.of('messages').length], [0, ['organizers_1', 'bar@example.org'], 2]);
});

test('an owner who signs in with Google gets our mail and can answer it; nobody else can', async () => {
  const primary: Record<string, string> = {};
  const w = world(primary);
  const organizerId = await w.db.insert('organizers', { name: 'Bar' });
  const member = async (name: string, role: string, way?: Row) => {
    const userId = await w.db.insert('users', { name });
    await w.db.insert('memberships', { userId, organizerId, role });
    if (way) await w.db.insert('signIns', { userId, ...way });
    return userId;
  };
  const mia = await member('Mia', 'owner', { method: 'google', email: 'Mia@gmail.com', emailKey: 'mia@gmail.com' });
  const jo = await member('Jo', 'manager');
  primary[jo] = 'jo@example.org';
  await member('Old', 'manager', { method: 'google', email: 'info@bar.example' }); // no key: proven once, whoever has the mailbox now
  await member('Staff', 'staff', { method: 'google', email: 'staff@gmail.com', emailKey: 'staff@gmail.com' });
  const stranger = await w.db.insert('users', { name: 'X' });
  await w.db.insert('signIns', { userId: stranger, method: 'google', email: 'x@gmail.com', emailKey: 'x@gmail.com' });
  const threadId = await w.db.insert('threads', thread({ organizerId }));

  const messageId = await w.db.insert('messages', { threadId, from: 'admin', body: 'Hallo', via: 'app' });
  await w.call('fanOut', { messageId });
  assert.deepEqual(w.planned.filter((p) => p.name === 'email:out').map((p) => p.args.to[0]).sort(), ['info@bar.example', 'jo@example.org', 'mia@gmail.com']);

  const answer = async (from: string, dmarc?: string) => {
    const id = await w.db.insert('inboundMail', { emailId: from, from, to: [], status: 'new' });
    const posted = await w.call('file', { id, from, to: [`t-${'a'.repeat(32)}@reply.mitda.de`], text: 'Ja', headers: {}, dmarc });
    return posted ? (await w.db.get(posted)).userId : (await w.db.get(id)).reason;
  };
  assert.equal(await answer('Mia <mia@Gmail.com>', 'pass'), mia);
  assert.equal(await answer('jo@example.org'), jo);
  assert.equal(await answer('mia@gmail.com', 'fail'), 'dmarc fail');
  for (const from of ['x@gmail.com', 'nobody@example.org', 'info@bar.example']) assert.equal(await answer(from, 'pass'), 'unknown sender');
});

test('a mail whose fetch died is fetched again three times, then it waits for an admin', async () => {
  const w = world();
  const now = Date.now();
  const id = await w.db.insert('inboundMail', { status: 'new', _creationTime: now - 2 * HOUR });
  await w.db.insert('inboundMail', { status: 'new' }); // just came in: still at it
  for (let i = 0; i < 5; i++) await fns.retryStuck(w.ctx, now);
  assert.deepEqual(w.planned.map((p) => [p.name, p.args.id]), Array(3).fill(['inbound:fetch', id]));
  assert.deepEqual(w.of('inboundMail').map((m) => [m.status, m.reason]), [['unmatched', 'interrupted'], ['new', undefined]]);
});

test('what a source put in under a venue’s name costs the venue nothing and is no news to it', async () => {
  for (const [source, level, told] of [['organizer', 'trusted', true], ['manual', undefined, false], ['Kulturkalender', undefined, false]] as const) {
    for (const how of ['hide', 'resolve']) {
      const w = world();
      const admin = await w.db.insert('users', { isAdmin: true });
      const organizerId = await w.db.insert('organizers', { name: 'Bar', approvedCount: 0, status: 'active', trust: source === 'organizer' ? 'partner' : undefined });
      await w.db.insert('memberships', { userId: admin, organizerId, role: 'owner' });
      const id = await w.db.insert('events', { title: 'Jam', source, organizerId, status: 'published', startsAt: Date.now() + HOUR, categories: [] });
      if (source !== 'organizer') w.of('organizers')[0].approvedCount = 9; // trusted by the rule, so there is something to lose
      if (how === 'hide') await w.call('hide', { kind: 'event', id, reason: 'Falsch' }, admin);
      else await w.call('resolve', { id: await w.db.insert('reports', { kind: 'event', targetId: id, reason: 'wrong', status: 'open', organizerId }), upheld: true }, admin);
      assert.deepEqual([w.of('organizers')[0].trust, w.of('notifications').length > 0, w.of('threads').length > 0], [level, told, told], `${source} ${how}`);
    }
  }
});
