import { useConvexAuth, useQuery } from 'convex/react';
import { useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { deviceValue } from '@/utils/device-value';
import { store } from '@/utils/guest';

// Admin and team controls inside the guest app (src/screens/here): who sees them, and "Als Gast ansehen", which hides
// them on this device so its owner sees the app as guests do. A device setting, like the appearance (src/utils/prefs.ts).

const KEY = 'mitda.guestView';
const asGuest = deviceValue(store.get(KEY) === 'on', (on) => store.set(KEY, on ? 'on' : ''));

export const useGuestView = () => useSyncExternalStore(asGuest.subscribe, asGuest.get, asGuest.get);
export const setGuestView = (on: boolean) => asGuest.set(on);

/** Who the signed-in person is to the controls (`why.me`), whatever "Als Gast ansehen" says: Konto's switch needs it. */
export function useStaffAccount() {
  const { isAuthenticated } = useConvexAuth();
  return useQuery(api.why.me, isAuthenticated ? {} : 'skip') ?? null;
}

/** The controls' viewer: null for guests and while "Als Gast ansehen" is on. One shared subscription for every card. */
export function useStaff() {
  const staff = useStaffAccount();
  return useGuestView() ? null : staff;
}
export type Staff = NonNullable<ReturnType<typeof useStaff>>;

/** May this viewer act on a thing of this organizer or Place? Admins on everything, a team on its own. */
export const canManage = (staff: Staff | null, of: { organizerId?: string | null; placeId?: string | null }) =>
  !!staff && (staff.admin || (!!of.organizerId && staff.organizers.includes(of.organizerId as never)) || (!!of.placeId && staff.places.includes(of.placeId as never)));
