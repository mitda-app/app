import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canAgain, locksOut, moves, needsLook, ratesOf, readEvent, refusal, retryable } from './mailState.ts';

test('a mail only moves up, whatever order the events come in', () => {
  assert.ok(moves('queued', 'delivered'));
  assert.ok(!moves('delivered', 'sent'));
  assert.ok(!moves('delivered', 'delayed'));
  assert.ok(!moves('bounced', 'bounced')); // the same event twice
  assert.ok(moves('delivered', 'bounced'));
  assert.ok(moves('delivered', 'complained'));
  assert.ok(moves('failed', 'delivered')); // our call timed out, the mail went
  assert.ok(!moves('failed', 'sent'));
});

test('a mistyped address is no work for us, a blocked one is', () => {
  assert.ok(!needsLook('login', 'bounced'));
  assert.ok(needsLook('login', 'suppressed')); // somebody cannot sign in
  assert.ok(needsLook('login', 'failed'));
  assert.ok(needsLook('request', 'bounced'));
  assert.ok(needsLook('waitlist', 'complained'));
  assert.ok(!needsLook('message', 'delayed'));
});

test('events: state, reason and our tag', () => {
  const data = { tags: { mail: 'm1' } };
  assert.deepEqual(readEvent({ type: 'email.delivered', data }), { tag: 'm1', state: 'delivered', reason: undefined });
  assert.deepEqual(readEvent({ type: 'email.bounced', data: { ...data, bounce: { type: 'Permanent', subType: 'General', message: 'no such user' } } }), { tag: 'm1', state: 'bounced', reason: 'General: no such user' });
  assert.equal(readEvent({ type: 'email.bounced', data: { ...data, bounce: { type: 'Transient', subType: 'MailboxFull' } } })?.soft, true);
  assert.equal(readEvent({ type: 'email.failed', data: { ...data, failed: { reason: 'reached_daily_quota' } } })?.reason, 'reached_daily_quota');
  assert.equal(readEvent({ type: 'email.suppressed', data: { ...data, suppressed: { type: 'OnAccountSuppressionList', message: 'x' } } })?.state, 'suppressed');
  assert.equal(readEvent({ type: 'email.opened', data }), null);
  assert.equal(readEvent({ type: 'email.delivered', data: {} }), null);
  assert.equal(readEvent({ type: 'toString', data }), null);
  assert.equal(readEvent({}), null);
});

test('refusals: said in words, retried only when that can help', () => {
  assert.equal(refusal(403, '{"name":"validation_error","message":"not verified"}'), '403: validation_error: not verified');
  assert.equal(refusal(0, 'timeout'), 'network: timeout');
  assert.equal(refusal(502, 'null'), '502: null');
  assert.ok(retryable(0, ''));
  assert.ok(retryable(503, ''));
  assert.ok(retryable(429, 'rate_limit_exceeded'));
  assert.ok(!retryable(429, 'daily_quota_exceeded'));
  assert.ok(retryable(409, 'concurrent_idempotent_requests'));
  assert.ok(!retryable(403, ''));
});

test('sent again: what still makes sense and still has its content', () => {
  const m = (kind: 'login' | 'message' | 'terms', state: 'bounced' | 'failed' | 'complained' | 'delivered' | 'dropped') => ({ kind, state, mailId: 'x' });
  assert.ok(canAgain(m('message', 'bounced'), false));
  assert.ok(canAgain(m('message', 'dropped'), true));
  assert.ok(!canAgain(m('message', 'failed'), false)); // the sender never had it, and our copy is gone
  assert.ok(!canAgain(m('message', 'complained'), true));
  assert.ok(!canAgain(m('message', 'delivered'), true));
  assert.ok(!canAgain(m('login', 'bounced'), true));
  assert.ok(!canAgain(m('terms', 'bounced'), false));
  assert.ok(!canAgain({ ...m('message', 'bounced'), fixed: 'again' }, true));
});

test('rates: spam did arrive, what is on its way counts nowhere yet', () => {
  const rows = (['delivered', 'delivered', 'complained', 'bounced', 'dropped', 'sent'] as const).map((state) => ({ kind: 'message' as const, state }));
  assert.deepEqual(ratesOf([{ kind: 'login', state: 'delivered' }, ...rows]), [{ kind: 'message', there: 3, lost: 2, spam: 1, way: 1 }, { kind: 'login', there: 1, lost: 0, spam: 0, way: 0 }]);
});

test('a sign-in code that failed is an alarm, an unreadable address is not', () => {
  assert.ok(locksOut('login', 'failed', '403: x'));
  assert.ok(locksOut('login', 'suppressed'));
  assert.ok(!locksOut('login', 'failed', '422: validation_error'));
  assert.ok(!locksOut('login', 'bounced'));
  assert.ok(!locksOut('message', 'failed'));
});
