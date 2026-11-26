import { useMutation } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { useAge } from '@/hooks/use-age';
import { rememberPlan } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { clearPlan, usePlanTray } from '@/utils/plan-tray';

/** Turns the plan tray into a vote link and opens its share sheet. One place, so the plan bar and the Pläne tab do the same. */
export function useSharePlan() {
  const tray = usePlanTray();
  const router = useRouter();
  const createPlan = useMutation(api.plans.create);
  const { age } = useAge();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const token = await createPlan({ eventIds: tray as Id<'events'>[], age });
      rememberPlan(token);
      clearPlan();
      haptic.success();
      router.push({ pathname: '/share/[token]', params: { token } });
    } catch {
      haptic.error();
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return { share, busy, error };
}
