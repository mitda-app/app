import { toast } from '@/components/toast';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { PLAN_MAX, planSize, togglePlan, type PlanFace } from '@/utils/plan-tray';
import { learn } from '@/utils/tips';

/** The tap of a press event as the point a pick flies from; undefined for anything else (a menu item, a swipe). */
export const tapOf = (e: unknown) => {
  const n = (e as { nativeEvent?: { pageX?: number; pageY?: number } } | undefined)?.nativeEvent;
  // 0/0 is a press without a pointer (the keyboard, a screen reader): nothing to fly from.
  return typeof n?.pageX === 'number' && typeof n.pageY === 'number' && (n.pageX || n.pageY) ? { x: n.pageX, y: n.pageY } : undefined;
};

/**
 * Toggles the event (or, with `kind`, the place) in the plan tray; one haptic, the icon swap is the visual, and the one
 * ending of every commit: a toast that says what happened and what is next, with the way back (or that the plan is full).
 * `face`: how it looks, so the tray shows it at once. `from`: where it was tapped, so its picture flies from there.
 */
export function addToPlan(id: string, kind?: 'place', face?: PlanFace, from?: { x: number; y: number }) {
  const result = togglePlan(id, kind, face, from);
  if (result === 'full') haptic.error();
  else haptic.select();
  // The first + is what Entdecken's intro tip explains: done.
  if (result === 'added') learn('intro');
  // The undo is the bare toggle: taking it back says nothing more.
  const undo = () => void togglePlan(id, kind, face);
  if (result === 'full') toast.show(t('plan.max'));
  else toast.show(result === 'removed' ? t('plan.removed') : t(planSize() < PLAN_MAX ? 'plan.added' : 'plan.addedFull', { count: planSize() }), { undo });
  return result;
}

/** `addToPlan` for an event or place page: the toast is `addToPlan`'s own now, this only keeps the pages' call. */
export const useAddToPlan = () => (id: string, kind?: 'place', face?: PlanFace) => addToPlan(id, kind, face);
