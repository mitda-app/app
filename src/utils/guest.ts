import * as SecureStore from 'expo-secure-store';

import { appStore } from './app-store';
import { parseBirth, serializeBirth, type Birth } from './age';

// Guest identity for voting without an account (docs/tech/SHARING.md#guest-voting).
// Web: localStorage (memory during server rendering). Native: the keychain / keystore via expo-secure-store.
const memory: Record<string, string> = {};
const web = process.env.EXPO_OS === 'web';
const hasLocalStorage = typeof localStorage !== 'undefined';
// A keychain error (locked phone on a background launch, missing entitlement) must not crash startup: fall back to memory.
const secure = {
  get: (k: string) => {
    try {
      return SecureStore.getItem(k);
    } catch {
      return memory[k] ?? null;
    }
  },
  set: (k: string, v: string) => {
    memory[k] = v;
    try {
      SecureStore.setItem(k, v);
    } catch {}
  },
};
export const store = {
  get: (k: string) => (web ? (hasLocalStorage ? localStorage.getItem(k) : (memory[k] ?? null)) : secure.get(k)),
  set: (k: string, v: string) => (web ? (hasLocalStorage ? localStorage.setItem(k, v) : (memory[k] = v)) : secure.set(k, v)),
};

export function guestToken() {
  let token = store.get('mitda.guest');
  if (!token) {
    // randomUUID needs a secure context on web (not plain http on a LAN IP), so fall back for dev.
    token = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    store.set('mitda.guest', token);
  }
  return token;
}

export const savedName = () => store.get('mitda.name') ?? '';
export const saveName = (name: string) => store.set('mitda.name', name);

// Invite page a signed-out visitor was on, kept for an hour so sign-in can lead back to it (src/screens/invite).
export const savePendingInvite = (path: string) => store.set('mitda.invite', `${Date.now() + 3600_000} ${path}`);
export function takePendingInvite() {
  const [until, path] = (store.get('mitda.invite') ?? '').split(' ');
  if (path) store.set('mitda.invite', '');
  return Number(until) > Date.now() ? path : undefined;
}

// Sign-in nudge snoozes (src/utils/nudge.ts).
export function nudgeState() {
  try {
    return JSON.parse(store.get('mitda.nudge') ?? '{}');
  } catch {
    return {};
  }
}
export const saveNudgeState = (state: object) => store.set('mitda.nudge', JSON.stringify(state));

// Plans this device made or opened, newest first, so the Pläne tab works without an account (convex/plans.ts `mine`).
export function rememberedPlans(): string[] {
  try {
    return JSON.parse(store.get('mitda.plans') ?? '[]');
  } catch {
    return [];
  }
}
export const forgetPlan = (token: string) => store.set('mitda.plans', JSON.stringify(rememberedPlans().filter((x) => x !== token)));
/** Keeps its place when already known: opening an old plan again doesn't push the newer ones out. */
export const rememberPlan = (token: string) =>
  rememberedPlans().includes(token) || store.set('mitda.plans', JSON.stringify([token, ...rememberedPlans()].slice(0, 20)));

// Evenings this device saved or opened (Überrasch mich, convex/evenings.ts `mine`), newest first, like the plans above.
export function rememberedEvenings(): string[] {
  try {
    return JSON.parse(store.get('mitda.evenings') ?? '[]');
  } catch {
    return [];
  }
}
export const forgetEvening = (token: string) => store.set('mitda.evenings', JSON.stringify(rememberedEvenings().filter((x) => x !== token)));
export const rememberEvening = (token: string) =>
  rememberedEvenings().includes(token) || store.set('mitda.evenings', JSON.stringify([token, ...rememberedEvenings()].slice(0, 20)));

// Birth month + year and the feed's age card (docs/tech/AGE.md). Not reactive: components read it through src/hooks/use-age.ts.
export const savedBirth = () => parseBirth(store.get('mitda.birth'));
export const saveBirth = (birth: Birth | null) => store.set('mitda.birth', birth ? serializeBirth(birth) : '');
/** Home stop for "Wie komm ich heim?" (docs/tech/TRANSIT.md): name + position, never an address, never a MOTIS id. */
export type HomeStop = { name: string; lat: number; lng: number };
export function savedHome(): HomeStop | undefined {
  try {
    const h = JSON.parse(store.get('mitda.home') ?? 'null');
    return h && typeof h.name === 'string' && Number.isFinite(h.lat) && Number.isFinite(h.lng) ? h : undefined;
  } catch {
    return undefined;
  }
}
export const saveHome = (home: HomeStop | null) => store.set('mitda.home', home ? JSON.stringify(home) : '');
export const ageCardDismissed = () => appStore.get('mitda.ageCard') === '1';
export const dismissAgeCard = () => appStore.set('mitda.ageCard', '1');

/** Places this device already sent a missing-hours notice for, so a second look-up sends nothing. The newest 40 (SecureStore wants values under 2 KB). */
export const notifiedNoHours = (): string[] => JSON.parse(store.get('mitda.noHours') || '[]');
export const saveNotifiedNoHours = (id: string) => store.set('mitda.noHours', JSON.stringify([id, ...notifiedNoHours()].slice(0, 40)));
