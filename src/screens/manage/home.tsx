import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { roleCovers } from '@convex/lib/roles';
import { GAP_TOTAL } from '@convex/lib/placeGaps';
import { CITY_TZ, nightOf } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ListRow, reviewBadge, Section, SwitchRow } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Appear, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { StoryCard, type BlobName } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, radius, space, usePoster } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { gapLabel } from './gaps';
import { profileDone, stageOf, type Stage } from './journey';
import { Actions, Block, Columns, countText, Hero, InfoCard, Page, PageSkeleton, StubRow } from './page';
import { Counts, HowItWorks, RedemptionList, Signs, useRedemptions } from './redemptions';

type Home = FunctionReturnType<typeof api.manage.home>;
type Deal = Home['deals'][number];

const HOME_REDEMPTIONS = 5;
// Same night rule as the feed and the server: before 06:00 it is still last night.
const night = (ms: number) => nightOf(ms, CITY_TZ);

/** Skeleton in the shape of "Heute": blocks of rows in the page's columns. */
function HomeSkeleton() {
  return (
    <Page title="" wide>
      <Columns
        left={
          <>
            <PageSkeleton />
            <PageSkeleton />
          </>
        }
        right={<PageSkeleton />}
      />
    </Page>
  );
}

/** Venue switcher and the way into the activity list. The switcher only shows when there is somewhere to switch to. */
function HeroControls({ org, activity = true }: { org: string; activity?: boolean }) {
  const router = useRouter();
  const mine = useQuery(api.manage.myOrganizers);
  const unread = useQuery(api.notify.unreadCount) ?? 0;
  // Staff (`activity` off) can't read the conversation: manager and up.
  const messages = useQuery(api.threads.unread, activity ? { organizerId: org } : 'skip') ?? 0;
  const several = !!mine && (mine.organizers.length > 1 || mine.isAdmin);
  if (!several && !activity) return null;
  const sections = [
    {
      title: t('manage.shell.organizers'),
      options: (mine?.organizers ?? []).map((o) => ({
        value: o._id as string,
        label: o.name,
      })),
    },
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
          label={unread > 0 ? t('manage.shell.activityUnread', { n: countText(unread) }) : t('manage.shell.activity')}
          onPress={() => router.push(`/manage/${org}/activity` as Href)}
        />
      ) : null}
      {activity ? (
        // A message from us waits: the more important of the two, so a question we asked isn't missed.
        <Button
          variant={messages > 0 ? 'filled' : 'tonal'}
          icon="mail"
          label={messages > 0 ? t('manage.threads.unread', { n: countText(messages) }) : t('manage.shell.messages')}
          onPress={() => router.push(`/manage/${org}/messages` as Href)}
        />
      ) : null}
    </>
  );
}

/** Today's redemptions, live. The only block staff get. */
function RedemptionsBlock({ org, numbers }: { org: string; numbers?: boolean }) {
  const router = useRouter();
  const { data, clock, live } = useRedemptions(org);
  if (!data) return <PageSkeleton />;
  const more = data.today.length - HOME_REDEMPTIONS;
  return (
    <>
      <Block title={t('manage.shell.redemptions.today')}>
        {live ? <Signs signs={live.signs} /> : null}
        {data.today.length > 0 ? <RedemptionList rows={data.today} clock={clock} live={live?.live} limit={HOME_REDEMPTIONS} /> : null}
        {/* Staff always see how it works; managers only until the first guest has redeemed today. */}
        {data.today.length === 0 || !numbers ? <HowItWorks /> : null}
        {data.counts.month > 0 ? (
          // Comes with the first redemption, and sits under a list that grows live.
          <Appear>
            <Section>
              <ListRow
                icon="chart"
                title={t('manage.shell.redemptions.all')}
                subtitle={more > 0 ? t('manage.shell.redemptions.more', { count: more }) : undefined}
                onPress={() => router.push(`/manage/${org}/redemptions` as Href)}
              />
            </Section>
          </Appear>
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

type Check = FunctionReturnType<typeof api.manage.checklist>;

// One friend for a task; the welcome gets the sign that just went on.
const CREW: Record<Exclude<Stage, 'live'>, readonly BlobName[]> = {
  hidden: ['neon'],
  profile: ['calm'],
  first: ['cheering'],
  review: ['cheeky'],
  trust: ['smiling'],
};

/**
 * Where the venue stands and the one thing to do next, in the brand's voice: the first thing a venue reads on "Heute".
 * Gone once it is trusted, has posted and its profile is complete.
 */
function StatusCard({ org, home, stage, waiting }: { org: string; home: Home; stage: Exclude<Stage, 'live'>; waiting: number }) {
  const router = useRouter();
  const poster = usePoster();
  const { organizer, places } = home;
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);
  // The place that needs the most, so the button lands where the work is.
  const open = [...places].sort((a, b) => b.gaps.length - a.gaps.length)[0];
  const gaps = open?.gaps ?? [];
  const profile = stage === 'profile';
  const at = `manage.shell.journey.stage.${stage}`;
  const action =
    profile || (stage === 'hidden' && gaps.length > 0)
      ? {
          label: t('manage.shell.journey.fillProfile'),
          onPress: go(`place/${open._id}`),
        }
      : stage === 'first' || stage === 'hidden'
        ? { label: t('manage.shell.newEvent'), onPress: go('event/new') }
        : null;
  return (
    // The stage changes live (we publish the place, approve an entry): the card cross-fades to the next one.
    <Swap id={stage}>
      <StoryCard
        crew={CREW[stage]}
        align="start"
        eyebrow={t(`${at}.eyebrow`, {
          done: profile ? profileDone(gaps) : organizer.approvedCount,
          total: profile ? GAP_TOTAL : organizer.trustAfter,
        })}
        title={t(`${at}.title`)}
        body={t(`${at}.body`, {
          place: open?.name ?? organizer.name,
          gaps: gaps.map(gapLabel).join(', '),
          count: stage === 'review' ? waiting : organizer.trustAfter - organizer.approvedCount,
          total: organizer.trustAfter,
        })}
      >
        {/* One line: the step at the start, the guide at the end in the poster's own text colour. */}
        <Actions style={{ justifyContent: 'space-between' }}>
          <Actions>
            {/* The screen's one brand-filled button while it is there. */}
            {action ? <Button icon={stage === 'first' ? 'add' : undefined} label={action.label} onPress={action.onPress} /> : null}
            {stage === 'first' ? <Button variant="tonal" icon="add" label={t('manage.shell.newDeal')} onPress={go('deal/new')} /> : null}
          </Actions>
          <Button variant="plain" color={poster.fg} label={t('manage.shell.journey.guideShort')} onPress={go('guide')} />
        </Actions>
      </StoryCard>
    </Swap>
  );
}

/** For a venue we still review: every step from "accepted" to "everything goes live at once", ticked as it happens. Gone once the venue is trusted. */
function Journey({ org, home, check }: { org: string; home: Home; check: Check }) {
  const router = useRouter();
  const { organizer, places, deals } = home;
  const open = places.find((p) => p.gaps.length > 0);
  const visible = places.some((p) => p.status === 'published');
  const steps = [
    {
      key: 'accepted',
      done: true,
      hint: t('manage.shell.journey.acceptedHint', {
        date: formatDate(organizer.since),
      }),
    },
    {
      key: 'profile',
      done: !open,
      hint: open
        ? t('manage.shell.journey.missing', {
            gaps: open.gaps.map(gapLabel).join(', '),
          })
        : undefined,
      path: open && `place/${open._id}`,
    },
    // Ours to do: we set the pin and publish. Nothing to tap.
    {
      key: 'visible',
      done: visible,
      hint: visible ? undefined : t('manage.shell.journey.visibleHint'),
    },
    {
      key: 'event',
      done: check.hasUpcoming || home.events.length > 0,
      hint: t('manage.shell.setup.eventHint'),
      path: 'event/new',
    },
    {
      key: 'deal',
      done: deals.length > 0,
      hint: t('manage.shell.setup.dealHint'),
      path: 'deal/new',
    },
  ];
  return (
    <Block
      title={t('manage.shell.journey.title')}
      hint={t('manage.shell.setup.progress', {
        done: organizer.approvedCount,
        total: organizer.trustAfter,
      })}
    >
      <View style={{ flexDirection: 'row', gap: space.xs }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: organizer.trustAfter }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: space.xs,
              borderRadius: radius.full,
              backgroundColor: i < organizer.approvedCount ? colors.label : colors.fill,
            }}
          />
        ))}
      </View>
      <Section>
        {steps.map((s) => (
          <ListRow
            key={s.key}
            icon={s.done ? 'checked' : 'unchecked'}
            title={t(`manage.shell.journey.${s.key}`)}
            subtitle={s.done && s.key !== 'accepted' ? t('manage.shell.setup.done') : s.hint}
            onPress={s.done || !s.path ? undefined : () => router.push(`/manage/${org}/${s.path}` as Href)}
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
  const staff = !!membership && !roleCovers(membership.role, 'manager');
  const home = useQuery(api.manage.home, mine && !staff ? { organizerId: org, now } : 'skip');
  // "Heute" only knows the next 7 days; a first event may be further out. Asked with the page, so nothing arrives late.
  const check = useQuery(api.manage.checklist, mine && !staff ? { organizerId: org, now } : 'skip');
  const setDealStatus = useMutation(api.manage.setDealStatus).withOptimisticUpdate((store, { dealId, status }) => {
    const cur = store.getQuery(api.manage.home, { organizerId: org, now });
    if (cur)
      store.setQuery(
        api.manage.home,
        { organizerId: org, now },
        {
          ...cur,
          deals: cur.deals.map((d) => (d._id === dealId ? { ...d, status } : d)),
        },
      );
  });

  if (membership && staff) {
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
  if (!home || !check) return <HomeSkeleton />;

  const { organizer, events, deals, places } = home;
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);

  const tonight = events.filter((e) => night(e.startsAt) === night(now));
  const later = events.filter((e) => night(e.startsAt) !== night(now));
  const liveEvents = tonight.filter((e) => e.status === 'published' && !e.review).length;
  const liveDeals = deals.filter((d) => d.status === 'active' && !d.review).length;
  const rejected = [
    ...events
      .filter((e) => e.review === 'rejected')
      .map((e) => ({
        key: e._id as string,
        title: e.title,
        note: e.reviewNote,
        path: `event/${e._id}`,
      })),
    ...deals
      .filter((d) => d.review === 'rejected')
      .map((d) => ({
        key: d._id as string,
        title: d.title,
        note: d.reviewNote,
        path: `deal/${d._id}`,
      })),
    // A place keeps the reason of its last rejected name/address change until the next change.
    ...places
      .filter((p) => p.reviewNote && !p.pendingChange)
      .map((p) => ({
        key: p._id as string,
        title: p.name,
        note: p.reviewNote,
        path: `place/${p._id}`,
      })),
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

  // An admin acting as the venue is not the one to onboard.
  const stage = organizer.asAdmin
    ? 'live'
    : stageOf({
        trusted: organizer.trusted,
        places,
        hasContent: check.hasUpcoming || events.length > 0 || deals.length > 0,
        waiting,
      });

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
    setDealStatus({
      organizerId: org,
      dealId: d._id,
      status: on ? 'active' : 'paused',
    }).then((r) => {
      const key = r.review === 'pending' ? 'dealSubmitted' : r.status === 'active' ? 'dealOn' : 'dealOff';
      const undo = () =>
        void setDealStatus({
          organizerId: org,
          dealId: d._id,
          status: on ? 'paused' : 'active',
        }).catch(fail);
      toast.show(t(`manage.shell.${key}`, { title: d.title }), plain ? { undo } : undefined);
    }, fail);
  };

  const attention =
    rejected.length > 0 || waiting > 0 ? (
      // Comes and goes live, as an admin decides.
      <Appear>
        <Block title={t('manage.shell.attention')}>
          {rejected.map((r) => (
            <InfoCard key={r.key} alert icon="warning" title={r.title} body={r.note ?? t('manage.shell.noReason')} action={{ label: t('manage.shell.fix'), onPress: go(r.path) }} />
          ))}
          {waiting > 0 ? <InfoCard icon="time" title={t('manage.shell.waiting', { count: waiting })} hint={t('manage.shell.waitingHint')} /> : null}
        </Block>
      </Appear>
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
            {stage !== 'live' ? <StatusCard org={org} home={home} stage={stage} waiting={waiting} /> : null}
            {!organizer.trusted && !organizer.asAdmin ? <Journey org={org} home={home} check={check} /> : null}
            {attention}

            <Block title={t('manage.shell.tonightTitle')}>
              {tonight.length > 0 ? (
                eventRows(tonight, false)
              ) : (
                <Message
                  icon="calendar"
                  title={t('manage.shell.noTonight')}
                  action={{
                    label: t('manage.shell.newEvent'),
                    onPress: go('event/new'),
                  }}
                />
              )}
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
                    <View key={d._id}>
                      <ListRow title={d.title} subtitle={d.placeName} badge={reviewBadge(d.review, d.status)} onPress={go(`deal/${d._id}`)} />
                      {/* Waiting for review: nothing to switch until an admin has decided. */}
                      {d.review === 'pending' ? null : <SwitchRow label={t('manage.content.active')} accessibilityLabel={d.title} value={d.status === 'active'} onValueChange={(on) => toggle(d, on)} />}
                    </View>
                  ))}
                </Section>
              ) : (
                <Message
                  icon="deal"
                  title={t('manage.shell.noDeals')}
                  action={{
                    label: t('manage.shell.newDeal'),
                    onPress: go('deal/new'),
                  }}
                />
              )}
            </Block>
          </>
        }
        right={
          <>
            <RedemptionsBlock org={org} numbers />

            <Block title={t('manage.shell.actions')}>
              <View style={{ gap: space.sm }}>
                {/* The screen's one brand-filled button, unless the status card above asks for something first. */}
                <Button
                  variant={stage === 'hidden' || stage === 'profile' || stage === 'first' ? 'tonal' : 'filled'}
                  icon="bolt"
                  label={t('manage.shell.tonightCta')}
                  onPress={go('deal/new?preset=tonight')}
                />
                <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center' }}>
                  {t('manage.shell.tonightHint')}
                </ThemedText>
                <Actions style={{ paddingTop: space.xs }}>
                  <Button variant="tonal" icon="add" label={t('manage.shell.newEvent')} onPress={go('event/new')} style={{ flexGrow: 1 }} />
                  <Button variant="tonal" icon="add" label={t('manage.shell.newDeal')} onPress={go('deal/new')} style={{ flexGrow: 1 }} />
                </Actions>
              </View>
            </Block>

            <Block title={t('manage.shell.placesTeam')}>
              <Section>
                {places.map((p) => (
                  <ListRow
                    key={p._id}
                    icon="store"
                    title={p.name}
                    subtitle={
                      p.gaps.length > 0
                        ? t('manage.shell.journey.missing', {
                            gaps: p.gaps.map(gapLabel).join(', '),
                          })
                        : undefined
                    }
                    badge={
                      p.pendingChange
                        ? {
                            label: t('manage.shell.changePending'),
                            tone: 'default',
                          }
                        : reviewBadge(undefined, p.status)
                    }
                    onPress={go(`place/${p._id}`)}
                  />
                ))}
                <ListRow icon="group" title={t('manage.shell.team')} onPress={go('team')} />
                <ListRow icon="mail" title={t('manage.shell.askUs')} onPress={go('messages')} />
                <ListRow icon="help" title={t('manage.shell.journey.guide')} onPress={go('guide')} />
              </Section>
            </Block>
          </>
        }
      />
    </Page>
  );
}
