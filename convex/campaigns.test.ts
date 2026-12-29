/// <reference types="node" />
// Run: node --test convex/campaigns.test.ts
// `deals.given` (convex/campaigns.ts `countRound`) stands in for a count over all rounds: after every write that changes
// what counts it must say what a recount says, or a venue pours more than the brand pays for.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';

const DAY = 86_400_000;
process.env.IP_HASH_SALT = 'test';
const fns = await bundle(
  `export * from './campaigns'; export { activate, dispute, judge, cancel, cleanupClaims, anonymize } from './redemptions'; export { cleanup } from './retention';
   export { freeze } from './recap'; export { purgePlace } from './lib/binKinds/places'; export { counted } from './lib/redeem';`,
  { './flags': 'export const flagOn = async () => true;' },
);

type Row = Record<string, any>;
const campaign = {
  brand: 'Hopfenhof', color: '#0F3D2E', onColor: '#F6EBCB', accent: '#E8AE2D', title: 'Hopfenhof-Runde', minGroupSize: 4, perk: 'Eine Runde Fassbrause',
  validWeekdays: [1, 2, 3, 4, 5, 6, 7], validFromDate: Date.now() - DAY, validToDate: Date.now() + 9 * DAY, rounds: 100, perPlace: 20, delivery: 'us',
};

async function setup() {
  const { db, of } = world();
  const gone: string[] = [];
  const storage = { getUrl: async (id: string) => `https://files/${id}`, delete: async (id: string) => void gone.push(id) };
  const ctx = (me?: string) => ({ db, storage, me, scheduler: { runAfter: async () => null, runAt: async () => null, cancel: async () => null }, auth: { getUserIdentity: async () => null }, runQuery: async () => null });
  const call = (me: string | undefined, name: string, args: Row = {}) => fns[name]._handler(ctx(me), args);
  const cityId = await db.insert('cities', { slug: 'x', timezone: 'Europe/Berlin' });
  const admin = await db.insert('users', { name: 'Ada', isAdmin: true });
  const guest = await db.insert('users', { name: 'Gast' });
  const boss = await db.insert('users', { name: 'Bo' });
  const organizerId = await db.insert('organizers', { name: 'Kessel', status: 'active', cityId, terms: { version: '2099-01-01', at: 0 } });
  await db.insert('memberships', { userId: boss, organizerId, role: 'owner' });
  const placeId = await db.insert('places', { name: 'Kessel', status: 'published', cityId, organizerId, lat: 50.83, lng: 12.92 });
  const id = await call(admin, 'save', { ...campaign, logoId: '_storage_1' });
  await call(admin, 'setStatus', { id, status: 'open' });
  const dealId = await call(admin, 'adminJoin', { campaignId: id, placeId });
  await call(admin, 'setStock', { dealId, done: true });
  const claim = (over: Row = {}) => db.insert('redemptions', { dealId, placeId, organizerId, userId: guest, groupSize: 5, day: '2026-12-29', claimedUntil: Date.now() + 9e5, deviceKey: 'd', perk: 'x', alcoholFree: false, ...over });
  const activate = (redemptionId: string) => call(guest, 'activate', { redemptionId, lat: 50.8301, lng: 12.9201, accuracy: 5.5, platform: 'ios' });
  /** The number on the deal, which must be what its rows say. */
  const given = () => {
    const n = of('deals').find((d) => d._id === dealId)!.given ?? 0;
    assert.equal(n, of('redemptions').filter((r) => r.dealId === dealId && fns.counted(r)).length);
    return n;
  };
  return { db, of, call, ctx, gone, admin, guest, boss, organizerId, placeId, cityId, id, dealId, claim, activate, given };
}

test('the kept number of rounds is what a recount says, after every way a round starts or stops counting', async () => {
  const s = await setup();
  const [a, b, c, open, trial] = [await s.claim(), await s.claim(), await s.claim(), await s.claim(), await s.claim({ trial: true })];
  assert.equal(s.given(), 0);
  for (const r of [a, b, c, a]) await s.activate(r); // the second tap on `a` counts nothing
  assert.equal(s.given(), 3);
  await s.activate(trial);
  assert.equal(s.given(), 3);
  await s.call(s.guest, 'cancel', { redemptionId: open });
  assert.equal(s.given(), 3);

  const says = (redemptionId: string, reason: string | null) => s.call(s.boss, 'dispute', { redemptionId, reason });
  await says(a, 'absent');
  assert.equal(s.given(), 2);
  await says(a, 'twice'); // another reason, still one group out
  assert.equal(s.given(), 2);
  await says(a, null);
  assert.equal(s.given(), 3);
  await says(a, 'absent');
  await says(b, 'fewer');
  assert.equal(s.given(), 1);
  await s.call(s.admin, 'judge', { id: a, counts: true });
  assert.equal(s.given(), 2);
  await s.call(s.admin, 'judge', { id: b, counts: false });
  await s.call(s.admin, 'judge', { id: b, counts: true }); // answered already
  assert.equal(s.given(), 2);

  // An objection nobody answered is settled with the month.
  await says(c, 'absent');
  await s.call(undefined, 'freeze', { organizerId: s.organizerId, month: '2026-12' });
  assert.equal(s.of('redemptions').find((r) => r._id === c)!.dispute.counts, false);
  assert.equal(s.given(), 1);

  const joined = (await s.call(s.admin, 'adminGet', { id: s.id })).joined[0];
  const report = await s.call(undefined, 'report', { token: s.of('campaigns')[0].reportToken });
  assert.deepEqual([joined.given, (await s.call(s.admin, 'adminList'))[0].given, report.given, report.people], [1, 1, 1, 5]);

  // After 90 days without the guest, after 3 years gone.
  const age = (days: number) => s.of('redemptions').forEach((r) => (r._creationTime = Date.now() - days * DAY));
  age(91);
  await s.call(undefined, 'anonymize');
  assert.equal(s.given(), 1);
  age(3 * 365 + 1);
  await s.call(undefined, 'cleanup');
  assert.equal(s.of('redemptions').length, 0);
  assert.equal(s.given(), 0);
});

test('a deal that a merge moved keeps its number right when the old Place is purged; a deal without a campaign gets none', async () => {
  const s = await setup();
  for (const r of [await s.claim(), await s.claim()]) await s.activate(r);
  const winner = await s.db.insert('places', { name: 'Kessel', status: 'published', cityId: s.cityId });
  await s.db.patch(s.dealId, { placeId: winner });
  assert.equal(s.given(), 2);
  assert.equal(await fns.purgePlace(s.ctx(), s.of('places')[0]), true);
  assert.equal(s.of('redemptions').length, 0);
  assert.equal(s.given(), 0);

  const own = await s.db.insert('deals', { placeId: winner, status: 'active', tiers: [] });
  await s.db.patch(winner, { lat: 50.83, lng: 12.92 });
  await s.activate(await s.claim({ dealId: own, placeId: winner }));
  assert.equal(s.of('deals').find((d) => d._id === own)!.given, undefined);
});

test('a new logo takes the old file along, the same one stays', async () => {
  const s = await setup();
  await s.call(s.admin, 'save', { id: s.id, ...campaign });
  await s.call(s.admin, 'save', { id: s.id, ...campaign, logoId: '_storage_1' });
  assert.deepEqual(s.gone, []);
  await s.call(s.admin, 'save', { id: s.id, ...campaign, logoId: '_storage_2' });
  assert.deepEqual(s.gone, ['_storage_1']);
  assert.equal(s.of('deals')[0].brand.logoUrl, 'https://files/_storage_2');
  await s.call(s.admin, 'save', { id: s.id, ...campaign, logoId: null });
  assert.deepEqual(s.gone, ['_storage_1', '_storage_2']);
});
