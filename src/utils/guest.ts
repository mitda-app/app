import * as SecureStore from 'expo-secure-store';

import { HOUR } from '@convex/lib/time';

import { appStore } from './app-store';
import { parseBirth, serializeBirth, type Birth } from './age';

// Guest identity for voting without an account (docs/tech/SHARING.md#guest-voting).
// Native: identity (below) in the keychain / keystore via expo-secure-store, everything else (settings, tips, saves) in
// appStore (src/utils/app-store.ts). Web: both are localStorage (app-store.web.ts).
const memory: Record<string, string> = {};
const native = process.env.EXPO_OS !== 'web';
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
/** Who this device is: stays in the keychain. Every other key is UI state for appStore. */
const IDENTITY = new Set(['mitda.guest', 'mitda.name', 'mitda.device', 'mitda.invite', 'mitda.plans', 'mitda.evenings', 'mitda.birth', 'mitda.home']);
const inKeychain = (k: string) => IDENTITY.has(k) || k.startsWith('mitda.attest.');
// UI keys lived in the keychain before: the first read of each per session moves an old value over, once.
const moved = new Set<string>();
function uiGet(k: string) {
  const v = appStore.get(k);
  if (v !== null || moved.has(k)) return v;
  moved.add(k);
  const old = secure.get(k);
  if (old === null) return null;
  appStore.set(k, old);
  SecureStore.deleteItemAsync(k).catch(() => {});
  return old;
}

export const store = {
  get: (k: string) => (!native ? appStore.get(k) : inKeychain(k) ? secure.get(k) : uiGet(k)),
  set: (k: string, v: string) => {
    if (native && inKeychain(k)) secure.set(k, v);
    else {
      moved.add(k);
      appStore.set(k, v);
    }
  },
  /** A JSON value, or `fallback` when missing, empty or corrupt. Callers still check its shape. */
  json<T>(k: string, fallback: T): T {
    try {
      const v = store.get(k);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
};

/** The account whose things this phone remembers, once its guest votes went over to it (`ClaimGuestVotes`). */
export const phoneOwner = () => store.get('mitda.owner') || undefined;
export const savePhoneOwner = (userId: string) => store.set('mitda.owner', userId);
/** What a person leaves on the phone. Birth, home and the kept night have their own (src/utils/forget-person.ts). */
export const forgetIdentity = () => ['mitda.guest', 'mitda.name', 'mitda.invite', 'mitda.invitedBy', 'mitda.plans', 'mitda.evenings', 'mitda.gatherings', 'mitda.owner'].forEach((k) => store.set(k, ''));

/** randomUUID needs a secure context on web (not plain http on a LAN IP), so fall back for dev. */
export const randomId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export function guestToken() {
  let token = store.get('mitda.guest');
  if (!token) {
    token = randomId();
    store.set('mitda.guest', token);
  }
  return token;
}

export const savedName = () => store.get('mitda.name') ?? '';
export const saveName = (name: string) => store.set('mitda.name', name);

// The page a signed-out visitor asked to sign in on (an invite, a web gate: `useGate`), kept for an hour so sign-in can
// lead back to it (`ResumeInvite`).
export const savePendingInvite = (path: string) => store.set('mitda.invite', `${Date.now() + HOUR} ${path}`);
export function takePendingInvite() {
  const [until, path] = (store.get('mitda.invite') ?? '').split(' ');
  if (path) store.set('mitda.invite', '');
  return Number(until) > Date.now() ? path : undefined;
}

// The crew link a signed-out visitor last opened: Konto's stage names whose it is ("Lena ist schon mitda.").
export const invitedBy = () => store.get('mitda.invitedBy') || undefined;
export const saveInvitedBy = (token: string) => store.set('mitda.invitedBy', token);

// Sign-in nudge snoozes (src/utils/nudge.ts).
export const nudgeState = () => store.json('mitda.nudge', {});
export const saveNudgeState = (state: object) => store.set('mitda.nudge', JSON.stringify(state));

// What a guest picked on the interest poster (src/screens/start), before any account: category keys. `undefined`:
// never asked. Not reactive: components read it through src/hooks/use-interests.ts.
export function savedInterests(): string[] | undefined {
  const list = store.json<string[] | null>('mitda.interests', null);
  return Array.isArray(list) ? list.filter((c) => typeof c === 'string') : undefined;
}
export const saveInterests = (interests: string[]) => store.set('mitda.interests', JSON.stringify(interests));

// Plans this device made or opened, newest first, so the Pläne tab works without an account (convex/plans.ts `mine`).
export const rememberedPlans = () => store.json<string[]>('mitda.plans', []);
export const forgetPlan = (token: string) => store.set('mitda.plans', JSON.stringify(rememberedPlans().filter((x) => x !== token)));
/** Keeps its place when already known: opening an old plan again doesn't push the newer ones out. */
export const rememberPlan = (token: string) =>
  rememberedPlans().includes(token) || store.set('mitda.plans', JSON.stringify([token, ...rememberedPlans()].slice(0, 20)));

// Evenings this device saved or opened (Überrasch mich, convex/evenings.ts `mine`), newest first, like the plans above.
export const rememberedEvenings = () => store.json<string[]>('mitda.evenings', []);
export const forgetEvening = (token: string) => store.set('mitda.evenings', JSON.stringify(rememberedEvenings().filter((x) => x !== token)));
export const rememberEvening = (token: string) =>
  rememberedEvenings().includes(token) || store.set('mitda.evenings', JSON.stringify([token, ...rememberedEvenings()].slice(0, 20)));

// Einladungen this device made or opened (convex/gatherings.ts `mine`), newest first, like the plans above.
export const rememberedGatherings = () => store.json<string[]>('mitda.gatherings', []);
export const forgetGathering = (token: string) => store.set('mitda.gatherings', JSON.stringify(rememberedGatherings().filter((x) => x !== token)));
export const rememberGathering = (token: string) =>
  rememberedGatherings().includes(token) || store.set('mitda.gatherings', JSON.stringify([token, ...rememberedGatherings()].slice(0, 20)));

// Birth month + year and the feed's age card (docs/tech/AGE.md). Not reactive: components read it through src/hooks/use-age.ts.
export const savedBirth = () => parseBirth(store.get('mitda.birth'));
export const saveBirth = (birth: Birth | null) => store.set('mitda.birth', birth ? serializeBirth(birth) : '');
/** Home stop for "Wie komm ich heim?" (docs/tech/TRANSIT.md): name + position, never an address, never a MOTIS id. */
/** `short`: the header button's label (street and number, or the stop without its town); older saves have none. */
/** `stop`: a transit stop (else an address or a located spot), so distances say "from your stop". */
export type HomeStop = { name: string; short?: string; lat: number; lng: number; stop?: boolean };
export function savedHome(): HomeStop | undefined {
  const h = store.json<HomeStop | null>('mitda.home', null);
  return h && typeof h.name === 'string' && Number.isFinite(h.lat) && Number.isFinite(h.lng) ? h : undefined;
}
export const saveHome = (home: HomeStop | null) => store.set('mitda.home', home ? JSON.stringify(home) : '');
export const ageCardDismissed = () => appStore.get('mitda.ageCard') === '1';
export const dismissAgeCard = () => appStore.set('mitda.ageCard', '1');

/** Places this device already sent a missing-hours notice for, so a second look-up sends nothing. The newest 40. */
export const notifiedNoHours = () => store.json<string[]>('mitda.noHours', []);
export const saveNotifiedNoHours = (id: string) => store.set('mitda.noHours', JSON.stringify([id, ...notifiedNoHours()].slice(0, 40)));
