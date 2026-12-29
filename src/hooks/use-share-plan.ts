import { useMutation } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { defaultAt } from '@convex/lib/plan';
import { CITY_TZ } from '@convex/lib/time';
import { useAge } from '@/hooks/use-age';
import { firstName, useMe } from '@/hooks/use-me';
import { guestToken, rememberPlan, savedName } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';
import { clearPlan, planKinds } from '@/utils/plan-tray';

/** Turns the plan tray into a vote link and opens its share sheet. One place, so the plan bar and the Pläne tab do the same. */
export function useSharePlan({ onMade }: { /** The plan sheet: it shows the sharing itself, as its next step, so no second sheet opens. */ onMade?: (token: string) => void } = {}) {
  const router = useRouter();
  const createPlan = useMutation(api.plans.create);
  const { age } = useAge();
  const me = useMe();
  const [busy, setBusy] = useState(false);
  // The i18n key of the last failure: 'rate limited' (convex/plans.ts create) has its own line.
  const [error, setError] = useState<false | 'plan.error' | 'plan.tooMany'>(false);

  // `offer`: these options and their time instead of the tray's, which then stays as it is ("Noch mal?", docs/tech/VISITS.md).
  // Resolves to whether the plan was made.
  const make = async (offer?: { eventIds: string[]; placeIds: string[]; at?: number }) => {
    if (busy) return false;
    setBusy(true);
    setError(false);
    let ok = false;
    // The device stays the plan's planner, also without an account: it can fix and delete it.
    // With the planner's name when one is known, so the link says who asks; else the share sheet asks for it.
    const { eventIds, placeIds } = offer ?? planKinds();
    const plan = {
      eventIds: eventIds as Id<'events'>[],
      placeIds: placeIds as Id<'places'>[],
      // A place has no time of its own. No extra step before the link exists: the plan starts with tonight, and the
      // share sheet asks "Wann?" right above its buttons (docs/tech/SHARING.md "Places in a plan").
      at: placeIds.length > 0 ? (offer?.at ?? defaultAt(Date.now(), CITY_TZ)) : undefined,
      age,
      guestToken: guestToken(),
      name: firstName(me?.name) ?? (savedName().trim() || undefined),
    };
    // No `finally` and no `? :` in the `try`, as in useRun: React Compiler skips a hook with either.
    try {
      const token = await createPlan(plan);
      rememberPlan(token);
      if (!offer) clearPlan();
      haptic.success();
      if (onMade) onMade(token);
      else router.push({ pathname: '/share/[token]', params: { token } });
      ok = true;
    } catch (e) {
      haptic.error();
      setError(errorCode(e) === 'rate limited' ? 'plan.tooMany' : 'plan.error');
    }
    setBusy(false);
    return ok;
  };
  // `share` goes straight onto buttons: their press event must not arrive as an offer.
  return { share: () => make(), shareOffer: make, busy, error };
}
