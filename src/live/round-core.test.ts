/// <reference types="node" />
// Run: node --test src/live/round-core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CITY_TZ } from '../../convex/lib/time.ts';
import { de } from '../i18n/live.ts';
import { liveEndsAt, parseRoundData, parseRoundSaved, roundAndroidSpec, roundLabels, type RoundLiveState } from './round-core.ts';

const at = (s: string) => Date.parse(`2026-11-27T${s}:00+01:00`);
const STATE: RoundLiveState = { meetAt: at('22:30'), spot: 'entrance', here: ['Lena'], total: 4, last: { name: 'Lena', say: 'here' }, status: 'on' };

// A tiny i18n-js stand-in over the real German strings.
const t = (key: string, vars: Record<string, string | number> = {}) =>
  ((de.round as Record<string, string>)[key.replace('live.round.', '')] ?? key).replace(/%\{(\w+)\}/g, (_, k: string) => String(vars[k]));
const hm = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { timeZone: CITY_TZ, hour: '2-digit', minute: '2-digit' });
const opts = (now: number) => ({ t, hm, now, scheme: 'mitda://', color: '#004AFD' });

test('before meetAt: counts down to the meeting, then swaps to "Treffpunkt jetzt"', () => {
  const s = roundAndroidSpec('r1', 'Atomino', STATE, opts(at('21:00')));
  assert.equal(s.slot, 'round');
  assert.equal(s.title, 'Am Eingang · 22:30');
  assert.equal(s.text, '1 von 4 da · Lena ist da · Atomino');
  assert.equal(s.sub, 'Treffen in');
  assert.equal(s.when, STATE.meetAt);
  assert.equal(s.ongoing, true);
  assert.equal(s.timeoutAt, liveEndsAt(STATE));
  assert.equal(s.url, 'mitda://r/r1');
  assert.equal(s.nextAt, STATE.meetAt);
  assert.equal(s.next?.title, 'Treffpunkt jetzt · Am Eingang');
  assert.equal(s.next?.text, 'Lena · 1 von 4 da · Atomino');
  assert.equal(s.next?.when, undefined);
});

test('after meetAt it starts in the meeting phase; pre-drink place by name', () => {
  const s = roundAndroidSpec('r1', 'Atomino', { ...STATE, spot: 'place', spotName: 'Bei Kim' }, opts(at('22:40')));
  assert.equal(s.title, 'Treffpunkt jetzt · Vorglühen: Bei Kim');
  assert.equal(s.next, undefined);
});

test('parseRoundData reads the Expo data string and the object, rejects broken states', () => {
  const msg = { type: 'round', roundId: 'r1', state: STATE };
  const out = { roundId: 'r1', state: STATE };
  assert.deepEqual(parseRoundData({ dataString: JSON.stringify(msg) }), out);
  assert.deepEqual(parseRoundData(msg), out);
  assert.equal(parseRoundData({ ...msg, state: { ...STATE, status: 'maybe' } }), null);
  assert.equal(parseRoundData({ ...msg, state: { ...STATE, here: [1] } }), null);
  assert.equal(parseRoundData({ dataString: '{"type":"heimweg"}' }), null);
  assert.equal(parseRoundData({ dataString: 'nope' }), null);
});

test('parseRoundSaved round-trips and drops broken storage', () => {
  const saved = { roundId: 'r1', id: 'a1', title: 'Atomino', state: STATE };
  assert.deepEqual(parseRoundSaved(JSON.stringify(saved)), saved);
  assert.equal(parseRoundSaved('{'), null);
  assert.equal(parseRoundSaved(JSON.stringify({ ...saved, title: 3 })), null);
});

test('roundLabels reads every key the native layout needs', () => {
  const l = roundLabels(t);
  assert.equal(l.hereOf, '%{n} von %{total} da');
  assert.ok(Object.values(l).every((v) => v && !v.startsWith('live.')));
});
