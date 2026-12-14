import { useSyncExternalStore } from 'react';

import { interestsOf, useMe } from '@/hooks/use-me';
import { CATEGORIES, type Category } from '@/utils/categories';
import { deviceValue } from '@/utils/device-value';
import { savedInterests, saveInterests } from '@/utils/guest';

// Every useInterests() subscribes to the one device value. `undefined`: this device was never asked.
const device = deviceValue(savedInterests(), (list) => saveInterests(list ?? []));

/** A guest's picks among today's categories, as the interest poster saved them. Outside React (setup reads it once). */
export const guestInterests = (): Category[] | undefined => {
  const list = device.get();
  return list && CATEGORIES.filter((c) => list.includes(c));
};
export const setGuestInterests = (interests: Category[]) => device.set(interests);

/**
 * What the viewer is into: the account's interests when signed in, else what this device picked on the interest poster
 * (docs/tech/AUTH.md "Guest interests"). `picked`: the categories, for showing them. `ranked`: the same for the ranking
 * (docs/tech/RANKING.md), where "everything" and "nothing" both say nothing: undefined. `asked`: false until a guest
 * device has answered the poster (setup then asks instead).
 */
export function useInterests() {
  const me = useMe();
  const onDevice = useSyncExternalStore(device.subscribe, device.get, () => undefined);
  // While the account loads nothing is known yet: a signed-in person never sees the device's older picks flash by.
  const picked = me ? interestsOf(me) : me === null ? CATEGORIES.filter((c) => onDevice?.includes(c)) : [];
  // The stored lists themselves, so a memo that depends on `ranked` holds between renders.
  const list = me ? me.interests : onDevice;
  return { picked, ranked: picked.length && picked.length < CATEGORIES.length ? list : undefined, asked: !!me || onDevice !== undefined, loading: me === undefined };
}
