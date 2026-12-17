import { useMutation } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { leading } from '@convex/lib/plan';
import { useToast } from '@/components/toast';
import { t } from '@/i18n';
import { tieOfTwo, tossFor } from '@/screens/plans/coin';
import type { PlanView } from '@/screens/vote/options';
import { confirm } from '@/utils/confirm';
import { forgetPlan, guestToken } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { askReview, noteReview } from '@/utils/store-review';

/**
 * What can be done to a plan as a whole, the same from the "Pläne" tab and the vote page. Both ask first (`confirm`).
 * `fix`: the planner closes the vote. `remove`: the planner deletes it for everyone; anyone else takes their votes back
 * and drops it from this device. Row actions without a form: a refusal is a toast (COMPONENTS.md "Feedback").
 */
export function usePlanActions() {
  const toast = useToast();
  const lock = useMutation(api.plans.lock);
  const removePlan = useMutation(api.plans.remove);
  const [device] = useState(guestToken);
  const failed = () => {
    haptic.error();
    toast.show(t('common.error'));
  };

  return {
    // A tie of two is tossed for (./coin.tsx); otherwise the one in front is asked about.
    fix: (plan: PlanView) =>
      tieOfTwo(plan)
        ? tossFor(plan)
        : confirm({
            title: t('plans.fix'),
            body: t('plans.fixConfirm', { title: leading(plan.options)?.title }),
            action: t('plans.fix'),
            destructive: false,
            // The one ending: what stands now and that everyone hears of it. No way back: a fixed plan stays fixed.
            onConfirm: () =>
              lock({ token: plan.token, guestToken: device }).then(() => {
                haptic.success();
                toast.show(t('plans.fixed', { title: leading(plan.options)?.title }));
                // The vote link did its job: a good moment for the store review (docs/tech/REVIEWS.md).
                if (plan.voters >= 2) noteReview('fixed');
                askReview();
              }, failed),
          }),
    /** `done` runs once it is gone: leave the page, or re-read the device's plans. */
    remove: (plan: PlanView, done?: () => void) =>
      confirm({
        title: t(plan.mine ? 'plans.delete' : 'plans.leave'),
        body: t(plan.mine ? 'plans.deleteConfirm' : 'plans.leaveConfirm'),
        action: t(plan.mine ? 'common.delete' : 'common.remove'),
        onConfirm: () =>
          removePlan({ token: plan.token, guestToken: device })
            .then(() => {
              forgetPlan(plan.token);
              done?.();
              haptic.success();
              toast.show(t(plan.mine ? 'plans.deleted' : 'plans.left'));
            })
            .catch(failed),
      }),
  };
}
