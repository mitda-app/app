import type { Id } from '@convex/_generated/dataModel';
import { deviceValue } from '@/utils/device-value';
import { store } from '@/utils/guest';

// "Heimweg begleiten" (docs/tech/TRANSIT.md "Night reminder"): the reminders this device turned on, one per page path,
// kept until the night is over. Read by the switch (src/hooks/use-heimweg.ts), by <HeimwegSync /> at the root and by
// the Android push task (heimweg.android.ts), which starts the live notification from it.
const KEY = 'mitda.homeReminders';

export type Ref = {
  id: Id<'homeReminders'>;
  token: string;
  until: number;
  /** The live surface started for it, once: one the person swiped away is never posted again. */
  activity?: string;
  /** iOS: the activity's update token, until the server has it (<HeimwegSync /> sends it, again at the next start if that failed). */
  activityToken?: string;
  /** What the live surface shows, kept from the moment the reminder is set (the home label never leaves the device). Unset on older builds' refs. */
  title?: string;
  home?: string;
  /** The moment it was set for ("Zum Ende", a picked time): the card opens on it again. */
  at?: number;
};

function read(): Record<string, Ref> {
  const all = store.json<Record<string, Ref>>(KEY, {});
  return Object.fromEntries(Object.entries(all ?? {}).filter(([, r]) => typeof r?.id === 'string' && r.until > Date.now()));
}

const refs = deviceValue(read());

/** Every reminder of this device by page path: `useSyncExternalStore(heimwegRefs.subscribe, heimwegRefs.get, heimwegRefs.get)`. */
export const heimwegRefs = { get: refs.get, subscribe: refs.subscribe };

export function saveRef(target: string, ref: Ref | null) {
  const all = read();
  if (ref) all[target] = ref;
  else delete all[target];
  store.set(KEY, JSON.stringify(all));
  refs.set(all);
}
