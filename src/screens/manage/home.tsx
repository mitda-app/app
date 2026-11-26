import { Host, Switch } from '@expo/ui';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, reviewBadge, Section } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { Block, Columns, Hero, Page, StubRow } from './page';
import { Counts, HowItWorks, RedemptionList, RedemptionsSkeleton, useRedemptions } from './redemptions';
import { useToast } from './toast';

type Home = FunctionReturnType<typeof api.manage.home>;
type Deal = Home['deals'][number];

const HOME_REDEMPTIONS = 5;
// Same night rule as the feed and the server: before 06:00 it is still last night.
const night = (ms: number) => formatDate(ms - 6 * 3_600_000);

/** Skeleton in the shape of "Heute": hero, status line, then blocks of rows. */
function HomeSkeleton() {
  return (
    <Page title="" wide>
      <View style={{ gap: space.sm }}>
        <Skeleton width="70%" height={touchTarget} />
        <Skeleton width="45%" height={20} />
      </View>
      <Columns
        left={
          <>
            <RedemptionsSkeleton />
            <RedemptionsSkeleton />
          </>
        }
        right={<RedemptionsSkeleton />}
      />
    </Page>
  );
}

/** Venue switcher and the way into the activity list. The switcher only shows when there is somewhere to switch to. */
function HeroControls({ org, activity = true }: { org: string; activity?: boolean }) {
  const router = useRouter();
  const mine = useQuery(api.manage.myOrganizers);
  const unread = useQuery(api.notify.unreadCount) ?? 0;
  const several = !!mine && (mine.organizers.length > 1 || mine.isAdmin);
  if (!several && !activity) return null;
  const sections = [
    { title: t('manage.shell.organizers'), options: (mine?.organizers ?? []).map((o) => ({ value: o._id as string, label: o.name })) },
    {
      options: [
        { value: 'all', label: t('manage.shell.allVenues') },
        ...(mine?.isAdmin ? [{ value: 'admin', label: t('manage.shell.admin') }] : []),
      ],
    },
  ];
  return (
    <>
      {several ? (
        <MenuPill
          label={t('manage.shell.switchVenue')}
          active={false}
          sections={sections}
          selected={[org]}
          onSelect={(v) => {
            if (v === 'all' || v === 'admin') router.push((v === 'all' ? '/manage' : '/manage/admin') as Href);
            else if (v !== org) router.replace(`/manage/${v}` as Href);
          }}
        />
      ) : null}
      {activity ? (
        <Button
          variant="tonal"
          icon="bell"
          label={unread > 0 ? t('manage.shell.activityUnread', { n: unread > 99 ? '99+' : unread }) : t('manage.shell.activity')}
          onPress={() => router.push(`/manage/${org}/activity` as Href)}
          style={{ minHeight: touchTarget - space.sm, paddingHorizontal: space.lg }}
        />
      ) : null}
    </>
  );
}

/** Today's redemptions, live. The only block staff get. */
function RedemptionsBlock({ org, numbers }: { org: string; numbers?: boolean }) {
  const router = useRouter();
  const { data, clock } = useRedemptions(org);
  if (!data) return <RedemptionsSkeleton />;
  const more = data.today.length - HOME_REDEMPTIONS;
  return (
    <>
      <Block title={t('manage.shell.redemptions.today')}>
        {data.today.length > 0 ? <RedemptionList rows={data.today} clock={clock} limit={HOME_REDEMPTIONS} /> : null}
        {/* Staff always see how it works; managers only until the first guest has redeemed today. */}
        {data.today.length === 0 || !numbers ? <HowItWorks /> : null}
        {data.counts.month > 0 ? (
          <Section>
            <ListRow
              icon="chart"
              title={t('manage.shell.redemptions.all')}
              subtitle={more > 0 ? t('manage.shell.redemptions.more', { count: more }) : undefined}
              onPress={() => router.push(`/manage/${org}/redemptions` as Href)}
            />
          </Section>
        ) : null}
      </Block>
      {numbers ? (
        <Block title={t('manage.shell.redemptions.numbers')}>
          <Counts counts={data.counts} />
        </Block>
      ) : null}
    </>
  );
}

/** For a venue we still review: the three things that get it going, and how far the review is. Gone once the venue is trusted. */
function Checklist({ org, home, now }: { org: string; home: Home; now: number }) {
  const router = useRouter();
  const { organizer, places, deals } = home;
  const first = places[0];
  const place = useQuery(api.manage.place, first ? { organizerId: org, placeId: first._id } : 'skip');
  // "Heute" only knows the next 7 days; a first event may be further out.
  const upcoming = useQuery(api.manage.events, { organizerId: org, scope: 'upcoming', now });
  if ((first && place === undefined) || upcoming === undefined) return <Skeleton height={touchTarget * 4} />;

  const steps = [
    ...(first ? [{ key: 'picture' as const, done: !!(place?.imageId || place?.imageUrl), path: `place/${first._id}` }] : []),
    { key: 'event' as const, done: upcoming.length > 0 || home.events.length > 0, path: 'event/new' },
    { key: 'deal' as const, done: deals.length > 0, path: 'deal/new' },
  ];
  return (
    <Block title={t('manage.shell.setup.title')} hint={t('manage.shell.setup.progress', { done: organizer.approvedCount, total: organizer.trustAfter })}>
      <View style={{ flexDirection: 'row', gap: space.xs }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: organizer.trustAfter }, (_, i) => (
          <View key={i} style={{ flex: 1, height: space.xs, borderRadius: radius.full, backgroundColor: i < organizer.approvedCount ? colors.label : colors.fill }} />
        ))}
      </View>
      <Section>
        {steps.map((s) => (
          <ListRow
            key={s.key}
            icon={s.done ? 'checked' : 'unchecked'}
            title={t(`manage.shell.setup.${s.key}`)}
            subtitle={s.done ? t('manage.shell.setup.done') : t(`manage.shell.setup.${s.key}Hint`)}
            onPress={s.done ? undefined : () => router.push(`/manage/${org}/${s.path}` as Href)}
          />
        ))}
      </Section>
    </Block>
  );
}

/** "Heute": what needs you, tonight, the deal switches, redemptions as they happen, and the ways into everything else. */
export function ManageHome({ org }: { org: string }) {
  const router = useRouter();
  const toast = useToast();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const mine = useQuery(api.manage.myOrganizers);
  // Staff can't read the home query (manager and up); admins who aren't members are simply not in the list.
  const membership = mine?.organizers.find((o) => o._id === org);
  const staff = membership?.role === 'staff';
  const home = useQuery(api.manage.home, mine && !staff ? { organizerId: org, now } : 'skip');
  const setDealStatus = useMutation(api.manage.setDealStatus).withOptimisticUpdate((store, { dealId, status }) => {
    const cur = store.getQuery(api.manage.home, { organizerId: org, now });
    if (cur) store.setQuery(api.manage.home, { organizerId: org, now }, { ...cur, deals: cur.deals.map((d) => (d._id === dealId ? { ...d, status } : d)) });
  });

  if (membership?.role === 'staff') {
    // Staff only look at the guest's screen: the redemptions, and nothing they could not use.
    return (
      <Page title="">
        <Hero title={membership.name} line={t('manage.shell.status.staff')}>
          <HeroControls org={org} activity={false} />
        </Hero>
        <RedemptionsBlock org={org} />
      </Page>
    );
  }
  if (!home) return <HomeSkeleton />;

  const { organizer, events, deals, places } = home;
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);

  const tonight = events.filter((e) => night(e.startsAt) === night(now));
  const later = events.filter((e) => night(e.startsAt) !== night(now));
  const liveEvents = tonight.filter((e) => e.status === 'published' && !e.review).length;
  const liveDeals = deals.filter((d) => d.status === 'active' && !d.review).length;
  const rejected = [
    ...events.filter((e) => e.review === 'rejected').map((e) => ({ key: e._id as string, title: e.title, note: e.reviewNote, path: `event/${e._id}` })),
    ...deals.filter((d) => d.review === 'rejected').map((d) => ({ key: d._id as string, title: d.title, note: d.reviewNote, path: `deal/${d._id}` })),
    // A place keeps the reason of its last rejected name/address change until the next change.
    ...places.filter((p) => p.reviewNote && !p.pendingChange).map((p) => ({ key: p._id as string, title: p.name, note: p.reviewNote, path: `place/${p._id}` })),
  ];
  const waiting = events.filter((e) => e.review === 'pending').length + deals.filter((d) => d.review === 'pending').length + places.filter((p) => p.pendingChange).length;
  const status =
    [
      liveEvents > 0 ? t('manage.shell.status.events', { count: liveEvents }) : null,
      liveDeals > 0 ? t('manage.shell.status.deals', { count: liveDeals }) : null,
      rejected.length > 0 ? t('manage.shell.status.attention', { count: rejected.length }) : null,
    ]
      .filter(Boolean)
      .join(' · ') || t('manage.shell.status.quiet');

  const toggle = (d: Deal, on: boolean) => {
    // The iOS switch brings its own haptic.
    if (process.env.EXPO_OS !== 'ios') haptic.toggle(on);
    const fail = (e: unknown) => {
      // Convex has already rolled the optimistic switch back.
      haptic.error();
      toast.show(errorText(e));
    };
    // Only the plain pause switch can be taken back; a draft or a hidden deal goes to review instead.
    const plain = !d.review && d.status !== 'draft';
    setDealStatus({ organizerId: org, dealId: d._id, status: on ? 'active' : 'paused' }).then((r) => {
      const key = r.review === 'pending' ? 'dealSubmitted' : r.status === 'active' ? 'dealOn' : 'dealOff';
      const undo = () => void setDealStatus({ organizerId: org, dealId: d._id, status: on ? 'paused' : 'active' }).catch(fail);
      toast.show(t(`manage.shell.${key}`, { title: d.title }), plain ? { undo } : undefined);
    }, fail);
  };

  const attention =
    rejected.length > 0 || waiting > 0 ? (
      <Block title={t('manage.shell.attention')}>
        <Section>
          {rejected.map((r) => (
            <ListRow
              key={r.key}
              icon="warning"
              title={r.title}
              subtitle={r.note ?? t('manage.shell.noReason')}
              badge={{ label: t('manage.shell.fix'), tone: 'default' }}
              onPress={go(r.path)}
            />
          ))}
          {waiting > 0 ? <ListRow icon="time" title={t('manage.shell.waiting', { count: waiting })} subtitle={t('manage.shell.waitingHint')} /> : null}
        </Section>
      </Block>
    ) : null;

  const eventRows = (list: Home['events'], day: boolean) => (
    <Section>
      {list.map((e) => (
        <StubRow
          key={e._id}
          time={e.startsAt}
          day={day}
          title={e.title}
          subtitle={e.placeName ?? undefined}
          badge={reviewBadge(e.review, e.status)}
          onPress={go(`event/${e._id}`)}
        />
      ))}
    </Section>
  );

  return (
    <Page title="" wide>
      <Hero title={organizer.name} line={organizer.asAdmin ? `${status}\n${t('manage.shell.asAdmin', { name: organizer.name })}` : status}>
        <HeroControls org={org} />
      </Hero>
      <Columns
        left={
          <>
            {!organizer.trusted && !organizer.asAdmin ? <Checklist org={org} home={home} now={now} /> : null}
            {attention}

            <Block title={t('manage.shell.tonightTitle')}>
              {tonight.length > 0 ? eventRows(tonight, false) : <ThemedText tone="secondaryLabel">{t('manage.shell.noTonight')}</ThemedText>}
            </Block>

            <Block title={t('manage.shell.week')}>
              {later.length > 0 ? eventRows(later, true) : null}
              <Section>
                <ListRow icon="calendar" title={t('manage.shell.allEvents')} onPress={go('events')} />
                <ListRow icon="repeat" title={t('manage.shell.series')} onPress={go('series')} />
              </Section>
            </Block>

            <Block title={t('manage.shell.deals')}>
              {deals.length > 0 ? (
                <Section>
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
                          <Switch value={d.status === 'active'} disabled={d.review === 'pending'} onValueChange={(on) => toggle(d, on)} />
                        </Host>
                      }
                    />
                  ))}
                </Section>
              ) : (
                <ThemedText tone="secondaryLabel">{t('manage.shell.noDeals')}</ThemedText>
              )}
            </Block>
          </>
        }
        right={
          <>
            <RedemptionsBlock org={org} numbers />

            <Block title={t('manage.shell.actions')}>
              <View style={{ gap: space.sm }}>
                {/* The screen's one brand-filled button. */}
                <Button icon="bolt" label={t('manage.shell.tonightCta')} onPress={go('deal/new?preset=tonight')} />
                <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center' }}>
                  {t('manage.shell.tonightHint')}
                </ThemedText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingTop: space.xs }}>
                  <Button variant="tonal" icon="add" label={t('manage.shell.newEvent')} onPress={go('event/new')} style={{ flexGrow: 1 }} />
                  <Button variant="tonal" icon="add" label={t('manage.shell.newDeal')} onPress={go('deal/new')} style={{ flexGrow: 1 }} />
                </View>
              </View>
            </Block>

            <Block title={t('manage.shell.placesTeam')}>
              <Section>
                {places.map((p) => (
                  <ListRow
                    key={p._id}
                    icon="store"
                    title={p.name}
                    badge={p.pendingChange ? { label: t('manage.shell.changePending'), tone: 'default' } : reviewBadge(undefined, p.status)}
                    onPress={go(`place/${p._id}`)}
                  />
                ))}
                <ListRow icon="group" title={t('manage.shell.team')} onPress={go('team')} />
              </Section>
            </Block>
          </>
        }
      />
    </Page>
  );
}
