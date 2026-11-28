import { useMutation } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { defaultAt } from '@convex/lib/plan';
import { useAge } from '@/hooks/use-age';
import { firstName, useMe } from '@/hooks/use-me';
import { guestToken, rememberPlan, savedName } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { clearPlan, planKinds } from '@/utils/plan-tray';

// One city for now (as src/utils/format.ts).
const TZ = 'Europe/Berlin';

/** Turns the plan tray into a vote link and opens its share sheet. One place, so the plan bar and the Pläne tab do the same. */
export function useSharePlan() {
  const router = useRouter();
  const createPlan = useMutation(api.plans.create);
  const { age } = useAge();
  const me = useMe();
  const [busy, setBusy] = useState(false);
  // The i18n key of the last failure: 'rate limited' (convex/plans.ts create) has its own line.
  const [error, setError] = useState<false | 'plan.error' | 'plan.tooMany'>(false);

  // `offer`: these options and their time instead of the tray's, which then stays as it is ("Nochmal?", docs/tech/VISITS.md).
  // Resolves to whether the plan was made.
  const make = async (offer?: { eventIds: string[]; placeIds: string[]; at?: number }) => {
    if (busy) return false;
    setBusy(true);
    setError(false);
    try {
      // The device stays the plan's planner, also without an account: it can fix and delete it.
      // With the planner's name when one is known, so the link says who asks; else the share sheet asks for it.
      const { eventIds, placeIds } = offer ?? planKinds();
      const token = await createPlan({
        eventIds: eventIds as Id<'events'>[],
        placeIds: placeIds as Id<'places'>[],
        // A place has no time of its own. No extra step before the link exists: the plan starts with tonight, and the
        // share sheet asks "Wann?" right above its buttons (docs/tech/SHARING.md "Places in a plan").
        at: placeIds.length > 0 ? (offer?.at ?? defaultAt(Date.now(), TZ)) : undefined,
        age,
        guestToken: guestToken(),
        name: firstName(me?.name) ?? (savedName().trim() || undefined),
      });
      rememberPlan(token);
      if (!offer) clearPlan();
      haptic.success();
      router.push({ pathname: '/share/[token]', params: { token } });
      return true;
    } catch (e) {
      haptic.error();
      setError(e instanceof ConvexError && e.data === 'rate limited' ? 'plan.tooMany' : 'plan.error');
      return false;
    } finally {
      setBusy(false);
    }
  };
  // `share` goes straight onto buttons: their press event must not arrive as an offer.
  return { share: () => make(), shareOffer: make, busy, error };
}
