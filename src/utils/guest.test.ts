/// <reference types="node" />
// Run: node --test src/utils/guest.test.ts
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';

// The phone's two stores as maps, in place of the native modules.
const phone = { keychain: new Map<string, string>(), app: new Map<string, string>(), locked: false };
Object.assign(globalThis, { phone });
const fakes: Record<string, string> = {
  'expo-secure-store': `const guard = () => { if (phone.locked) throw new Error('locked'); };
    export const getItem = (k) => (guard(), phone.keychain.get(k) ?? null);
    export const setItem = (k, v) => { guard(); phone.keychain.set(k, v); };
    export const deleteItemAsync = async (k) => void phone.keychain.delete(k);`,
  './app-store': 'export const appStore = { get: (k) => phone.app.get(k) ?? null, set: (k, v) => void phone.app.set(k, v) };',
  './age': 'export const parseBirth = () => null; export const serializeBirth = () => "";',
  '@convex/lib/time': 'export const HOUR = 3600000;',
};
registerHooks({
  resolve: (name, context, next) => (fakes[name] ? { url: `data:text/javascript,${encodeURIComponent(fakes[name])}`, shortCircuit: true } : next(name, context)),
});
process.env.EXPO_OS = 'ios';
const guest = await import('./guest.ts');

const KEY = 'mitda.gatherings';
beforeEach(() => {
  phone.keychain.clear();
  phone.app.clear();
  phone.locked = false;
});

test('a token list: newest first, a known one keeps its place, twenty at most', () => {
  guest.rememberPlan('a');
  guest.rememberPlan('b');
  guest.rememberPlan('a');
  assert.deepEqual(guest.rememberedPlans(), ['b', 'a']);
  guest.forgetPlan('b');
  assert.deepEqual(guest.rememberedPlans(), ['a']);
  assert.deepEqual(guest.rememberedEvenings(), []);
  for (let i = 0; i < 25; i++) guest.rememberPlan(`p${i}`);
  assert.equal(guest.rememberedPlans().length, 20);
  assert.equal(guest.rememberedPlans()[0], 'p24');
});

test('invitations stored in the app move into the keychain, and stay readable while it is locked', () => {
  phone.app.set(KEY, '["old"]');
  phone.locked = true;
  assert.deepEqual(guest.rememberedGatherings(), ['old']);
  assert.equal(phone.app.get(KEY), '["old"]');
  phone.locked = false;
  guest.rememberGathering('new');
  assert.equal(phone.keychain.get(KEY), '["new","old"]');
  assert.equal(phone.app.get(KEY), '');
});

test('signing out clears every list, also invitations that never moved', () => {
  guest.rememberPlan('a');
  guest.rememberEvening('b');
  phone.app.set(KEY, '["old"]');
  guest.forgetIdentity();
  assert.deepEqual([guest.rememberedPlans(), guest.rememberedEvenings(), guest.rememberedGatherings()], [[], [], []]);
  assert.ok(![...phone.keychain.values(), ...phone.app.values()].some((v) => v.includes('old')));
});
