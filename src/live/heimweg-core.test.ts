/// <reference types="node" />
// Run: node --test src/live/heimweg-core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CITY_TZ } from '../../convex/lib/time.ts';
import { de } from '../i18n/live.ts';
import { androidSpec, endsAt, isOver, labels, liveUrl, parseHeimwegPush, parseSaved, parseState, sameReminder, startable, type HeimwegState } from './heimweg-core.ts';

const at = (s: string) => Date.parse(`2026-11-27T${s}:00+01:00`);
const STATE: HeimwegState = { departs: at('23:35'), leaveAt: at('23:21'), stop: 'Bf Mitte', lines: 'RB30 › RB2', walkMin: 14, status: 'ok', live: true };
const ATTRS = { title: 'Atomino', home: 'Zuhause' };

// A tiny i18n-js stand-in over the real German strings.
const t = (key: string, vars: Record<string, string | number> = {}) =>
  (((de as Record<string, unknown>)[key.replace('live.', '')] as string | undefined) ?? key).replace(/%\{(\w+)\}/g, (_, k: string) => String(vars[k]));
const hm = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { timeZone: CITY_TZ, hour: '2-digit', minute: '2-digit' });
const opts = (now: number) => ({ t, hm, now, url: 'mitda://', color: '#004AFD' });

test('before leaving: counts down to leaveAt, then switches to the departure', () => {
  const s = androidSpec(ATTRS, STATE, opts(at('23:00')));
  assert.equal(s.title, '23:35 ab Bf Mitte');
  assert.equal(s.text, 'RB30 › RB2 · 14 Min. zu Fuß · Echtzeit · Atomino');
  assert.equal(s.sub, 'Los in');
  assert.equal(s.when, STATE.leaveAt);
  assert.equal(s.ongoing, true);
  assert.equal(s.timeoutAt, endsAt(STATE));
  assert.equal(s.nextAt, STATE.leaveAt);
  assert.equal(s.next?.title, 'Jetzt los: 23:35 ab Bf Mitte');
  assert.equal(s.next?.sub, 'Fährt in');
  assert.equal(s.next?.when, STATE.departs);
});

test('after leaveAt it starts in the departure phase, without a next phase', () => {
  const s = androidSpec(ATTRS, STATE, opts(at('23:25')));
  assert.equal(s.title, 'Jetzt los: 23:35 ab Bf Mitte');
  assert.equal(s.when, STATE.departs);
  assert.equal(s.next, undefined);
});

test('changed: the title says so; no real-time marker without live data', () => {
  const s = androidSpec(ATTRS, { ...STATE, status: 'changed', live: false }, opts(at('23:00')));
  assert.equal(s.title, 'Neue Verbindung: 23:35 ab Bf Mitte');
  assert.equal(s.text, 'RB30 › RB2 · 14 Min. zu Fuß · Atomino');
});

test('gone: no countdown, dismissible, first morning time', () => {
  const morning = { ...STATE, status: 'gone' as const, departs: Date.parse('2026-11-28T04:00:00+01:00'), leaveAt: Date.parse('2026-11-28T03:46:00+01:00') };
  const s = androidSpec(ATTRS, morning, opts(at('23:50')));
  assert.equal(s.title, 'Heute nichts mehr');
  assert.equal(s.text, 'Erste Verbindung morgen 04:00 ab Bf Mitte');
  assert.equal(s.when, undefined);
  assert.equal(s.ongoing, false);
  assert.equal(s.timeoutAt, at('23:50') + 3600_000);
});

test('isOver: two minutes after the departure', () => {
  assert.equal(isOver(STATE, STATE.departs + 60_000), false);
  assert.equal(isOver(STATE, STATE.departs + 120_000), true);
});

test('parseState rejects partial or inconsistent data', () => {
  assert.deepEqual(parseState(STATE), STATE);
  assert.equal(parseState({ ...STATE, status: 'late' }), null);
  assert.equal(parseState({ ...STATE, leaveAt: STATE.departs + 1 }), null);
  assert.equal(parseState({ ...STATE, departs: '23:35' }), null);
  assert.equal(parseState(null), null);
});

test('parseHeimwegPush reads the Expo data string, the object, and end', () => {
  const msg = { type: 'heimweg', state: STATE };
  assert.deepEqual(parseHeimwegPush({ dataString: JSON.stringify(msg) }), { state: STATE });
  assert.deepEqual(parseHeimwegPush({ body: JSON.stringify(msg) }), { state: STATE });
  assert.deepEqual(parseHeimwegPush(msg), { state: STATE });
  assert.deepEqual(parseHeimwegPush({ dataString: '{"type":"heimweg","end":true}' }), { end: true });
  assert.equal(parseHeimwegPush({ dataString: '{"type":"drop"}' }), null);
  assert.equal(parseHeimwegPush({ dataString: 'not json' }), null);
  // The reminder's page, and "Jetzt los" for a phone whose live notification is not up; anything else is dropped.
  const go = { title: 'Jetzt los', body: '23:35 ab Bf Mitte' };
  assert.deepEqual(parseHeimwegPush({ ...msg, target: '/e/abc_1', go }), { state: STATE, target: '/e/abc_1', go });
  assert.deepEqual(parseHeimwegPush({ ...msg, target: 'https://evil.example/', go: { title: 1 } }), { state: STATE });
});

test('liveUrl: a tap lands on the page’s way home; startable: the departure is ahead and within 8 h', () => {
  assert.equal(liveUrl('mitda://', '/e/abc_1'), 'mitda://e/abc_1?heim=1');
  assert.equal(liveUrl('mitda://'), 'mitda://');
  assert.equal(liveUrl('mitda://', '//evil.example'), 'mitda://');
  assert.ok(startable(STATE, at('20:00')));
  assert.ok(!startable(STATE, at('15:00')));
  assert.ok(!startable(STATE, at('23:36')));
});

test('sameReminder: another reminder never lands in the surface that is showing', () => {
  assert.ok(sameReminder('/e/a', '/e/a'));
  assert.ok(!sameReminder('/e/a', '/e/b'));
  assert.ok(sameReminder(undefined, '/e/b')); // started by an older build
  assert.ok(sameReminder('/e/a', undefined)); // sent by an older backend
});

test('parseSaved round-trips and drops broken storage', () => {
  const saved = { id: 'a1', attrs: ATTRS, state: STATE };
  assert.deepEqual(parseSaved(JSON.stringify(saved)), saved);
  assert.deepEqual(parseSaved(JSON.stringify({ ...saved, target: '/e/abc_1' })), { ...saved, target: '/e/abc_1' });
  assert.deepEqual(parseSaved(JSON.stringify({ ...saved, target: 7 })), saved);
  // The optional fields survive; junk in them is dropped, not the state.
  const more = { ...saved, state: { ...STATE, final: true, was: at('23:20') } };
  assert.deepEqual(parseSaved(JSON.stringify(more)), more);
  assert.deepEqual(parseSaved(JSON.stringify({ ...saved, state: { ...STATE, final: 'yes', was: 'x' } })), saved);
  assert.equal(parseSaved('{'), null);
  assert.equal(parseSaved(JSON.stringify({ ...saved, attrs: { title: 'x' } })), null);
});

test('labels reads every key the native layout needs', () => {
  const l = labels(t);
  assert.equal(l.walk, '%{min} Min. zu Fuß'); // the layout fills it in: a lost placeholder showed as '[missing "4" value]'
  assert.equal(l.leaveIn, 'Los in');
  assert.ok(Object.values(l).every((v) => v && !v.startsWith('live.')));
});
