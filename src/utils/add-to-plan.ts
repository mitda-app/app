import { useToast } from '@/components/toast';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { planSize, togglePlan, type PlanFace } from '@/utils/plan-tray';
import { learn } from '@/utils/tips';

/** The tap of a press event as the point a pick flies from; undefined for anything else (a menu item, a swipe). */
export const tapOf = (e: unknown) => {
  const n = (e as { nativeEvent?: { pageX?: number; pageY?: number } } | undefined)?.nativeEvent;
  // 0/0 is a press without a pointer (the keyboard, a screen reader): nothing to fly from.
  return typeof n?.pageX === 'number' && typeof n.pageY === 'number' && (n.pageX || n.pageY) ? { x: n.pageX, y: n.pageY } : undefined;
};

/**
 * Toggles the event (or, with `kind`, the place) in the plan tray; one haptic, the icon swap is the visual.
 * `face`: how it looks, so the tray shows it at once. `from`: where it was tapped, so its picture flies from there.
 */
export function addToPlan(id: string, kind?: 'place', face?: PlanFace, from?: { x: number; y: number }) {
  const result = togglePlan(id, kind, face, from);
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
  return (id: string, kind?: 'place', face?: PlanFace) => {
    const result = addToPlan(id, kind, face);
    if (result === 'added') toast.show(t('plan.count', { count: planSize() }), { undo: () => togglePlan(id, kind) });
    else if (result === 'full') toast.show(t('plan.max'));
    return result;
  };
}
