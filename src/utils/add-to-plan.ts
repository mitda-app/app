import { useToast } from '@/components/toast';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { planSize, togglePlan } from '@/utils/plan-tray';
import { learn } from '@/utils/tips';

/** Toggles the event (or, with `kind`, the place) in the plan tray; one haptic, the icon swap is the visual. */
export function addToPlan(id: string, kind?: 'place') {
  const result = togglePlan(id, kind);
  if (result === 'full') haptic.error();
  else haptic.select();
  // The first + is what Entdecken's intro tip explains: done.
  if (result === 'added') learn('intro');
  return result;
}

/**
 * `addToPlan` for an event or place page, where no plan bar shows the tray (W17): a toast says how many are in the plan
 * now (with an undo), or that it is full. Taking it out again is the button's own change, no toast.
 */
export function useAddToPlan() {
  const toast = useToast();
  return (id: string, kind?: 'place') => {
    const result = addToPlan(id, kind);
    if (result === 'added') toast.show(t('plan.count', { count: planSize() }), { undo: () => togglePlan(id, kind) });
    else if (result === 'full') toast.show(t('plan.max'));
    return result;
  };
}
