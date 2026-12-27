import { useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { MIN } from '@convex/lib/time';
import type { CardAction } from '@/components/card-menu';
import type { PageMenuItem } from '@/components/page-menu';
import { useNow } from '@/hooks/use-now';
import { canManage, useStaff } from '@/hooks/use-staff';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { openHere, type HereTarget } from './sheet';

/**
 * A card's "Verwalten" for its long-press menu (iOS beside the peek, Android at the finger, web on a long press: `hold`),
 * or none. No query per card: admins may act on everything, a team on its organizer's events and its own Places
 * (`why.me`); the sheet asks the backend again.
 */
export function useHereAction(target: HereTarget, of: { organizerId?: string | null; placeId?: string | null }): CardAction[] {
  const staff = useStaff();
  return canManage(staff, of) ? [{ title: t('here.manage'), icon: 'wrench.and.screwdriver', onPress: () => openHere(target), hold: true }] : [];
}

/** The page's ··· gets "Verwalten" first, once the backend says this viewer may act on the thing. Guests ask nothing. */
export function useHereMenu(target: HereTarget): PageMenuItem[] {
  const staff = useStaff();
  const now = queryClock(useNow(MIN), MIN);
  const item = useQuery(api.why.item, staff ? { kind: target.kind, id: target.id, now } : 'skip');
  return item ? [{ title: t('here.manage'), icon: 'admin', onPress: () => openHere(target) }] : [];
}
