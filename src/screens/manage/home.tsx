import { Host, Switch } from '@expo/ui';
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { ListRow, reviewBadge, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatShort } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { Page, PageSkeleton } from './page';

function Banner({ text }: { text: string }) {
  return (
    <ThemedView surface="fill" style={{ padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous' }}>
      <ThemedText variant="subhead">{text}</ThemedText>
    </ThemedView>
  );
}

/** "Heute": what is on this week, a pause switch per deal, and the ways into everything else. */
export function ManageHome({ org }: { org: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const mine = useQuery(api.manage.myOrganizers);
  // Staff can't read the home query (manager and up); admins who aren't members are simply not in the list.
  const staff = mine?.organizers.find((o) => o._id === org)?.role === 'staff';
  const home = useQuery(api.manage.home, mine && !staff ? { organizerId: org, now } : 'skip');
  const setDealStatus = useMutation(api.manage.setDealStatus).withOptimisticUpdate((store, { dealId, status }) => {
    const cur = store.getQuery(api.manage.home, { organizerId: org, now });
    if (cur) store.setQuery(api.manage.home, { organizerId: org, now }, { ...cur, deals: cur.deals.map((d) => (d._id === dealId ? { ...d, status } : d)) });
  });
  const [error, setError] = useState<string>();

  if (staff) {
    return (
      <Page title={t('manage.shell.title')}>
        <Message icon="time" title={t('manage.shell.staff')} />
      </Page>
    );
  }
  if (!home) {
    return (
      <Page title="">
        <PageSkeleton />
      </Page>
    );
  }

  const { organizer, events, deals, places } = home;
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);
  const toggle = (dealId: string, on: boolean) => {
    // The iOS switch brings its own haptic.
    if (process.env.EXPO_OS !== 'ios') haptic.toggle(on);
    setError(undefined);
    // On failure Convex rolls the optimistic switch back by itself.
    setDealStatus({ organizerId: org, dealId, status: on ? 'active' : 'paused' }).catch((e) => {
      haptic.error();
      setError(errorText(e));
    });
  };

  return (
    <Page title={organizer.name}>
      {organizer.asAdmin ? <Banner text={t('manage.shell.asAdmin', { name: organizer.name })} /> : null}
      {!organizer.trusted && !organizer.asAdmin ? (
        <Banner text={t('manage.shell.trust', { total: organizer.trustAfter, left: organizer.trustAfter - organizer.approvedCount })} />
      ) : null}

      <Section title={t('manage.shell.events')} footer={events.length === 0 ? t('manage.shell.noEvents') : undefined}>
        {events.map((e) => (
          <ListRow
            key={e._id}
            title={e.title}
            subtitle={[formatShort(e.startsAt), e.placeName].filter(Boolean).join(' · ')}
            badge={reviewBadge(e.review, e.status)}
            onPress={go(`event/${e._id}`)}
          />
        ))}
        <ListRow icon="add" title={t('manage.shell.newEvent')} onPress={go('event/new')} />
        <ListRow icon="calendar" title={t('manage.shell.allEvents')} onPress={go('events')} />
        <ListRow icon="repeat" title={t('manage.shell.series')} onPress={go('series')} />
      </Section>

      <Section title={t('manage.shell.deals')} footer={deals.length === 0 ? t('manage.shell.noDeals') : undefined}>
        {deals.map((d) => (
          <ListRow
            key={d._id}
            title={d.title}
            subtitle={d.placeName}
            badge={reviewBadge(d.review, d.status)}
            onPress={go(`deal/${d._id}`)}
            trailing={
              <Host matchContents>
                {/* Waiting for review: nothing to switch until an admin has decided. */}
                <Switch value={d.status === 'active'} disabled={d.review === 'pending'} onValueChange={(on) => toggle(d._id, on)} />
              </Host>
            }
          />
        ))}
        <ListRow icon="add" title={t('manage.shell.newDeal')} onPress={go('deal/new')} />
        <ListRow icon="bolt" title={t('manage.shell.tonight')} subtitle={t('manage.shell.tonightHint')} onPress={go('deal/new?preset=tonight')} />
      </Section>
      {error ? (
        <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}

      <Section title={t('manage.shell.places')}>
        {places.map((p) => (
          <ListRow
            key={p._id}
            icon="store"
            title={p.name}
            badge={p.pendingChange ? { label: t('manage.shell.changePending'), tone: 'default' } : reviewBadge(undefined, p.status)}
            onPress={go(`place/${p._id}`)}
          />
        ))}
        {organizer.role === 'owner' ? <ListRow icon="group" title={t('manage.shell.team')} onPress={go('team')} /> : null}
      </Section>
    </Page>
  );
}
