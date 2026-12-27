/// <reference types="node" />
// Run: node --test convex/mails.test.ts
// A mail's way through our code as it runs: handed over (email.ts), moved on by the signed webhook (http.ts), looked at
// (mails.ts). A small database in memory; the sender is a stand-in for `fetch`.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { getFunctionName } from 'convex/server';
import { build } from 'esbuild';

const KEY = Buffer.from('a secret of ours');
Object.assign(process.env, { SITE_URL: 'https://mitda.de', RESEND_API_KEY: 'k', AUTH_EMAIL_FROM: 'x@mitda.de', RESEND_WEBHOOK_SECRET: `whsec_${KEY.toString('base64')}` });
const dir = mkdtempSync(join(tmpdir(), 'mails-'));
after(() => rmSync(dir, { recursive: true, force: true }));

await build({
  stdin: {
    contents: "export { codeLost, deliver, out } from './email'; export { again, done, event, free, list, markLost, mended, note, offState, one, setOff, toMend } from './mails'; export { launch, launchDue, sendLaunch, standing } from './waitlist'; export { offToken } from './lib/mailOff'; export { default as http } from './http';",
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
    loader: 'ts',
  },
  outfile: join(dir, 'mails.mjs'),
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
        b.onResolve({ filter: /^(@convex-dev\/auth\/server|\.\/auth)$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const getAuthUserId = async (ctx) => ctx.me ?? null; export const auth = { addHttpRoutes() {} };' }));
      },
    },
  ],
});
type Row = Record<string, any>;
const fns: Row = await import(pathToFileURL(join(dir, 'mails.mjs')).href);

/** One backend: what `out` schedules runs at once, `answers` are the sender's to one call after the other. */
function world(answers: (Response | Error)[]) {
  const tables: Record<string, Row[]> = {};
  const of = (t: string) => (tables[t] ??= []);
  let n = 0;
  const find = (id: string) => of(id.split('_')[0]).find((r) => r._id === id);
  const db = {
    query: (t: string) => {
      let rows = [...of(t)];
      const by = (ok: (a: any, b: any) => boolean) => (k: string, v: unknown) => ((rows = rows.filter((r) => ok(r[k], v))), q);
      const q: Row = { eq: by((a, b) => a === b), lt: by((a, b) => a < b), gt: by((a, b) => a > b), gte: by((a, b) => a >= b) };
      const self: Row = { withIndex: (_: string, f?: (q: Row) => unknown) => (f?.(q), self), order: () => ((rows = rows.reverse()), self), take: async (k: number) => rows.slice(0, k), first: async () => rows[0] ?? null, unique: async () => rows[0] ?? null };
      return self;
    },
    normalizeId: (t: string, id: string) => (id.startsWith(`${t}_`) ? id : null),
    get: async (id: string) => find(id) ?? null,
    insert: async (t: string, doc: Row) => (of(t).push({ _id: `${t}_${++n}`, _creationTime: Date.now(), ...doc }), `${t}_${n}`),
    patch: async (id: string, p: Row) => void Object.assign(find(id)!, p),
    delete: async (id: string) => void of(id.split('_')[0]).splice(of(id.split('_')[0]).indexOf(find(id)!), 1),
  };
  const pushes: Row[] = [];
  const calls: { key: string; body: Row; to: string }[] = [];
  globalThis.fetch = (async (url: string, init: Row) => {
    calls.push({ to: `${init.method} ${url.replace('https://api.resend.com', '')}`, key: init.headers['Idempotency-Key'], body: JSON.parse(init.body ?? '{}') });
    const a = answers.shift()!;
    if (a instanceof Error) throw a;
    return a;
  }) as typeof fetch;
  const run = async (ref: any, args: Row): Promise<any> => {
    const name = getFunctionName(ref).split(':')[1];
    if (name === 'pushToUsers') return void pushes.push(args);
    return name === 'bounced' ? null : fns[name]._handler(ctx, args); // convex/legal.ts has its own tests
  };
  const ctx: Row = { db, runMutation: run, runQuery: run, scheduler: { runAfter: (_: number, ref: any, args: Row) => run(ref, args) } };
  const out = (more: Row = {}) => fns.out._handler(ctx, { from: 'x@mitda.de', to: ['Bar@Example.org'], subject: 's', text: 't', attempt: 0, maxAttempts: 3, backoffMs: 1, kind: 'message', ...more });
  const hook = async (event: Row, secret = KEY) => {
    const [id, at, body] = ['msg_1', String(Math.floor(Date.now() / 1000)), JSON.stringify(event)];
    const signature = `v1,${createHmac('sha256', secret).update(`${id}.${at}.${body}`).digest('base64')}`;
    const [handler] = fns.http.lookup('/resend/inbound', 'POST');
    return (await handler._handler(ctx, new Request('https://x/resend/inbound', { method: 'POST', body, headers: { 'svix-id': id, 'svix-timestamp': at, 'svix-signature': signature } }))).status;
  };
  return { ctx, of, calls, pushes, out, hook };
}
const took = () => Response.json({ id: 're_1' });

test('a mail: handed over with our tag, delivered, then sent back, then looked at', async () => {
  const w = world([took()]);
  await w.out();
  const [mail] = w.of('mails');
  assert.deepEqual([mail.to, mail.state, mail.mailId], ['bar@example.org', 'sent', 're_1']);
  assert.deepEqual(w.calls[0].body.tags, [{ name: 'mail', value: mail._id }]);
  const event = (type: string, more: Row = {}) => ({ type, data: { email_id: 're_1', to: ['bar@example.org'], tags: { mail: mail._id }, ...more } });
  assert.equal(await w.hook(event('email.bounced'), Buffer.from('not ours')), 400);
  assert.equal(mail.state, 'sent');
  assert.equal(await w.hook(event('email.delivered')), 200);
  assert.equal(await w.hook(event('email.delivery_delayed')), 200); // late: changes nothing
  assert.deepEqual([mail.state, mail.open], ['delivered', undefined]);
  assert.equal(await w.hook(event('email.bounced', { bounce: { type: 'Permanent', subType: 'General', message: 'gone' } })), 200);
  assert.deepEqual([mail.state, mail.reason, mail.open], ['bounced', 'General: gone', true]);
  assert.equal(await w.hook({ type: 'email.delivered', data: { email_id: 'x', tags: { mail: 'someone-elses' } } }), 200);
  const me = await w.ctx.db.insert('users', { isAdmin: true });
  await fns.done._handler({ ...w.ctx, me }, { id: mail._id });
  assert.equal(mail.open, undefined);
  assert.equal(mail.state, 'bounced');
});

test('a try without an answer is repeated with the same key, a refusal is not', async () => {
  const w = world([new Error('timeout'), took()]);
  await w.out();
  assert.equal(w.of('mails')[0].state, 'sent');
  assert.equal(w.calls.length, 2);
  assert.equal(w.calls[0].key, w.calls[1].key);
  const no = world([Response.json({ name: 'validation_error', message: 'not verified' }, { status: 403 })]);
  await assert.rejects(no.out());
  assert.equal(no.calls.length, 1);
  assert.deepEqual([no.of('mails')[0].state, no.of('mails')[0].reason, no.of('mails')[0].open], ['failed', '403: validation_error: not verified', true]);
});

test('the launch mail: nothing before the release, then a share a day, each address once and gone', async () => {
  const w = world(Array.from({ length: 50 }, took));
  for (let i = 0; i < 45; i++) await w.ctx.db.insert('waitlist', { email: `a${i}@example.org`, token: `t${i}`, confirmedAt: i + 1, ...(i === 1 && { lang: 'en' }) });
  await w.ctx.db.insert('waitlist', { email: 'never@example.org', token: 'x' });
  await fns.launchDue._handler(w.ctx, {});
  assert.equal(w.calls.length, 0);
  await assert.rejects(fns.launch._handler(w.ctx, {})); // not signed in
  w.ctx.me = await w.ctx.db.insert('users', { isAdmin: true });
  await fns.launch._handler(w.ctx, {});
  await fns.launch._handler(w.ctx, {});
  assert.equal(w.of('waitlistLaunch').length, 1);
  await fns.launchDue._handler(w.ctx, {});
  assert.deepEqual(w.calls.slice(0, 2).map((c) => [c.body.to[0], c.body.subject]), [['a0@example.org', 'mitda ist da'], ['a1@example.org', 'mitda is here']]);
  assert.equal(w.calls.length, 40);
  await fns.launchDue._handler(w.ctx, {}); // the day is used up
  assert.equal(w.calls.length, 40);
  assert.deepEqual(await fns.standing._handler(w.ctx, {}), { waiting: 5, released: true });
  w.of('rateLimits').length = 0; // the next day
  await fns.launchDue._handler(w.ctx, {});
  assert.equal(new Set(w.calls.map((c) => c.body.to[0])).size, 45);
  assert.deepEqual(w.of('waitlist').map((r) => r.email), ['never@example.org']);
});

test('no share left, lost on the way, and a sender that says nothing', async () => {
  const w = world(Array.from({ length: 60 }, took));
  for (let i = 0; i < 60; i++) await w.out();
  await w.out({ standIn: true });
  assert.equal(w.of('mails').at(-1)!.state, 'dropped');
  assert.equal(w.calls.length, 60);
  const me = await w.ctx.db.insert('users', { isAdmin: true });
  const later = Date.now() + 2 * 3_600_000;
  const list = () => fns.list._handler({ ...w.ctx, me }, { now: later });
  assert.equal((await list()).silent, true);
  w.of('mails').at(-2)!.state = 'delivered';
  assert.equal((await list()).silent, false);
  w.of('mails')[0].state = 'queued';
  await fns.markLost(w.ctx, later);
  assert.deepEqual([w.of('mails')[0].state, w.of('mails')[0].reason, w.of('mails')[0].open], ['failed', 'interrupted', true]);
});

const event = (type: string, mail: Row, more: Row = {}) => ({ type, data: { email_id: mail.mailId, tags: { mail: mail._id }, ...more } });
const hard = { bounce: { type: 'Permanent', subType: 'General' } };

test('sent again: from our outbox while the sender never had it, else from its copy, the address unblocked first', async () => {
  const w = world([Response.json({ message: 'down' }, { status: 403 }), took(), Response.json({ origin: 'bounce' }), Response.json({ deleted: true }), Response.json({ from: 'x@mitda.de', subject: 's', text: 'kept there', reply_to: ['t@reply'] }), took()]);
  const admin = await w.ctx.db.insert('users', { isAdmin: true });
  w.ctx.me = admin;
  await assert.rejects(w.out({ text: 'kept here', messageId: 'messages_9' }));
  const first = w.of('mails')[0];
  assert.equal((await fns.one._handler(w.ctx, { id: first._id })).again, true);
  await fns.again._handler(w.ctx, { id: first._id });
  assert.equal(w.calls[1].body.text, 'kept here');
  assert.deepEqual([first.fixed, first.open, w.of('mailOutbox').length], ['again', undefined, 0]);
  await assert.rejects(fns.again._handler(w.ctx, { id: first._id })); // once
  const second = w.of('mails')[1];
  assert.deepEqual([second.state, second.messageId], ['sent', 'messages_9']);
  await w.hook(event('email.bounced', second, hard));
  await fns.again._handler(w.ctx, { id: second._id });
  assert.deepEqual(w.calls.slice(2).map((c) => c.to), ['GET /suppressions/bar%40example.org', 'DELETE /suppressions/bar%40example.org', 'GET /emails/re_1', 'POST /emails']);
  assert.deepEqual([w.calls[5].body.text, w.calls[5].body.reply_to], ['kept there', 't@reply']);
});

test('who reported us as spam is not written to again, and only admins mend', async () => {
  const w = world([took(), Response.json({ origin: 'complaint' })]);
  await w.out();
  const [mail] = w.of('mails');
  await w.hook(event('email.suppressed', mail));
  await assert.rejects(fns.free._handler({ ...w.ctx, me: await w.ctx.db.insert('users', {}) }, { id: mail._id }));
  assert.equal(w.calls.length, 1);
  w.ctx.me = await w.ctx.db.insert('users', { isAdmin: true });
  await assert.rejects(fns.again._handler(w.ctx, { id: mail._id }), (e: Row) => e.data === 'spam report');
  assert.equal(w.calls.length, 2);
});

test('a later arrival settles a dead address, not a mail that never went out', async () => {
  const w = world([took(), Response.json({}, { status: 403 }), took()]);
  await w.out();
  await assert.rejects(w.out());
  await w.out();
  const [dead, failed, fine] = w.of('mails');
  dead._creationTime -= 2;
  failed._creationTime -= 1;
  await w.hook(event('email.bounced', dead, hard));
  assert.deepEqual([dead.open, failed.open], [true, true]);
  await w.hook(event('email.delivered', fine));
  assert.deepEqual([dead.open, failed.open], [undefined, true]);
});

test('a sign-in code: the person is told, the admins once an hour, and nothing of it is kept', async () => {
  const w = world([]);
  await w.ctx.db.insert('users', { isAdmin: true });
  await w.ctx.db.insert('loginCodes', { email: 'lena@example.org', code: '1' });
  const lost = () => fns.codeLost._handler(w.ctx, { email: 'Lena@example.org' });
  const id = await w.ctx.db.insert('mails', { kind: 'login', to: 'lena@example.org', state: 'sent', stateAt: 0 });
  assert.equal(await lost(), null);
  await fns.event._handler(w.ctx, { tag: id, state: 'bounced' });
  assert.equal(await lost(), 'gone');
  assert.equal(w.pushes.length, 0); // a typo is no alarm
  for (let i = 0; i < 2; i++) await fns.note._handler(w.ctx, { id: await w.ctx.db.insert('mails', { kind: 'login', to: 'a@example.org', state: 'queued', stateAt: 0 }), reason: '403: x' });
  assert.equal(w.pushes.length, 1);
  assert.equal(w.of('mailOutbox').length, 0);
  w.of('loginCodes').length = 0;
  assert.equal(await lost(), null); // nobody is signing in: it says nothing
});

test('unsubscribing: by the link and by the mail program, not with a made-up one', async () => {
  const w = world([]);
  const id = await w.ctx.db.insert('users', {});
  const token = await fns.offToken(id, 'push');
  const state = () => fns.offState._handler(w.ctx, { token });
  assert.deepEqual(await state(), { kind: 'push', off: false });
  const [post] = fns.http.lookup('/mail-off', 'POST');
  assert.equal((await post._handler(w.ctx, new Request(`https://x/mail-off?t=${token}`, { method: 'POST' }))).status, 200);
  assert.deepEqual([await state(), w.of('users')[0].mailOff], [{ kind: 'push', off: true }, ['push']]);
  assert.equal(await fns.setOff._handler(w.ctx, { token: token.replace('push', 'notice'), off: true }), false);
  assert.equal(await fns.setOff._handler(w.ctx, { token, off: false }), true);
  assert.equal(w.of('users')[0].mailOff, undefined);
});
