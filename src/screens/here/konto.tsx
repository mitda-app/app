import { useQuery } from 'convex/react';
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import { MIN } from '@convex/lib/time';
import { ListRow, SwitchRow } from '@/components/form';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { setGuestView, useGuestView, useStaffAccount } from '@/hooks/use-staff';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

/**
 * Konto's rows for admins and Place teams, beside "Mein Place": for admins the way to the admin's Heute with how much
 * waits there ("7 offen", the digest the admin's own start page counts), and for both "Als Gast ansehen". An array,
 * so `Section` draws its hairlines between them.
 */
export function useHereRows(): ReactNode[] {
  const staff = useStaffAccount();
  const guest = useGuestView();
  const admin = !!staff?.admin && !guest;
  // The admin's own count (src/screens/manage/admin/signals.ts `useDigest`): the same clock, so one subscription.
  const now = queryClock(useNow(MIN), MIN);
  const digest = useKept(useQuery(api.digest.today, admin ? { now } : 'skip'));
  const waiting = digest?.total ?? 0;
  if (!staff) return [];
  return [
    admin ? (
      <ListRow
        key="admin"
        icon="admin"
        title={t('here.queue')}
        subtitle={t('here.queueHint')}
        badge={waiting > 0 ? { label: t('here.queueBadge', { count: waiting }), tone: 'wait' } : undefined}
        href={'/manage/admin' as Href}
      />
    ) : null,
    <SwitchRow key="guest" icon="eye" label={t('here.guestView')} hint={t('here.guestViewHint')} value={guest} onValueChange={setGuestView} />,
  ].filter(Boolean);
}
