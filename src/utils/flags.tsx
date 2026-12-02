// Flags in the app (docs/tech/FLAGS.md §5–§7): one live query, a snapshot saved for the next start, admin forces on
// this device. The rules of which value a component reads are pure, in flags-core.ts.
import { useQueries } from 'convex/react';
import Constants from 'expo-constants';
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import { FLAGS, type FlagKey, type FlagValue } from '@convex/lib/flags';
import { savedCity } from '@/hooks/use-city';
import { appStore } from '@/utils/app-store';
import { deviceId } from '@/utils/device';
import { parseAnswer, parseJson, parseValues, readFlag, validValue, type Answer, type Overrides, type Read } from '@/utils/flags-core';
import { trackExposure } from '@/utils/funnel';

/** Release flags and kill switches: on or off. */
export type SwitchKey = { [K in FlagKey]: (typeof FLAGS)[K]['kind'] extends 'experiment' ? never : K }[FlagKey];
/** Experiments: one of their variants. */
export type ExperimentKey = Exclude<FlagKey, SwitchKey>;

const SNAPSHOT = 'mitda.flags';
const OVERRIDE = 'mitda.flags.override';
/** First start ever on native: how long the splash waits for the live answer (FLAGS.md §5.3). */
const FIRST_WAIT_MS = 800;

const load = (key: string): unknown => {
  try {
    return parseJson(appStore.get(key));
  } catch {
    return null;
  }
};
const save = (key: string, value: unknown) => {
  try {
    appStore.set(key, JSON.stringify(value));
  } catch {
    // No storage: the next start uses the defaults.
  }
};
/** What the server is told about this install; each fact is optional, so a failing one is left out. */
function facts(): Record<string, string> {
  const safe = (f: () => string | null | undefined) => {
    try {
      return f();
    } catch {
      return undefined;
    }
  };
  const all = { installId: safe(deviceId), surface: process.env.EXPO_OS, version: Constants.expoConfig?.version, city: safe(savedCity) };
  return Object.fromEntries(Object.entries(all).filter((e): e is [string, string] => typeof e[1] === 'string'));
}

// Admin forces (FLAGS.md §6): module state with listeners, so `setOverride` works from anywhere and every reader follows.
let overrides: Overrides | undefined;
const listeners = new Set<() => void>();
const currentOverrides = () => (overrides ??= parseValues(load(OVERRIDE)));
const onOverrides = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * Force a flag on this device only, live (`null` clears it). The server ignores it: a server-guarded flag is tested with
 * the `admins` audience. A value this build cannot use is ignored.
 * @use The admin page's "On my device".
 * @not Anything a non-admin can reach.
 */
export function setOverride(key: FlagKey, value: FlagValue | null): void {
  if (value !== null && !validValue(key, value)) return;
  const next = { ...currentOverrides() };
  if (value === null) delete next[key];
  else next[key] = value;
  overrides = next;
  save(OVERRIDE, next);
  listeners.forEach((l) => l());
}

/** This device's forces, for the admin page's badges. */
export function useOverrides(): Overrides {
  return useSyncExternalStore(onOverrides, currentOverrides, currentOverrides);
}

type Context = { snapshot: Answer | null; live: Answer | null; frozen: Map<FlagKey, Read> };
const FlagsContext = createContext<Context | null>(null);

/**
 * The flags of this session: the answer saved at the last start fixes release flags and experiments, the live answer
 * moves kill switches now and is saved for the next start. A failing query leaves the defaults; it never throws.
 * First start ever on native: holds the first frame (splash) for the live answer, at most 800 ms. Web never waits.
 * @use Once in the root layout, inside the Convex provider, around the app.
 * @not Anywhere else: a second one would fix its own snapshot.
 */
export function Flags({ children }: { children: ReactNode }) {
  const [snapshot] = useState(() => parseAnswer(load(SNAPSHOT)));
  // One map per session, filled as components first read a flag (flags-core `readFlag`).
  const [frozen] = useState(() => new Map<FlagKey, Read>());
  // Asked once per session: the facts only matter for release flags, which are fixed for it anyway.
  const queries = useMemo(() => ({ flags: { query: api.flags.mine, args: facts() } }), []);
  // `useQueries` hands back an error instead of throwing, so a missing or failing function (an older backend) leaves the defaults.
  const result: unknown = useQueries(queries).flags;
  const live = useMemo(() => (result instanceof Error ? null : parseAnswer(result)), [result]);
  useEffect(() => {
    if (live) save(SNAPSHOT, live);
  }, [live]);
  const wait = !snapshot && process.env.EXPO_OS !== 'web';
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWaited(true), FIRST_WAIT_MS);
    return () => clearTimeout(timer);
  }, [wait]);
  const value = useMemo(() => ({ snapshot, live, frozen }), [snapshot, live, frozen]);
  if (wait && result === undefined && !waited) return null;
  return <FlagsContext.Provider value={value}>{children}</FlagsContext.Provider>;
}

function useRead(key: FlagKey): Read {
  const ctx = useContext(FlagsContext);
  const forced = useOverrides();
  // Outside the provider (the root error screen): the build's default.
  return readFlag(key, { snapshot: ctx?.snapshot ?? null, live: ctx?.live ?? null, overrides: forced, frozen: ctx?.frozen ?? new Map() });
}

/**
 * A release flag (fixed for the session) or a kill switch (live). No loading state: it always has a value.
 * @use Showing or hiding what a flag guards. The server checks again (`flagOn`): hiding is only a suggestion.
 * @not An experiment (`useVariant`). Server code (`flagOn`).
 */
export function useFlag(key: SwitchKey): boolean {
  return useRead(key).value === true;
}

/**
 * An experiment's variant, fixed for the session. Counts an exposure (once a UTC day) when this install is in the
 * experiment and the variant is not forced on this device.
 * @use In the component that shows the difference, so the count means it was on screen.
 * @not Reading a variant without showing it (it would count an exposure that did not happen).
 */
export function useVariant(key: ExperimentKey): string {
  const { value, inExperiment, overridden } = useRead(key);
  const variant = String(value);
  useEffect(() => {
    if (inExperiment && !overridden) trackExposure(key, variant);
  }, [key, variant, inExperiment, overridden]);
  return variant;
}
