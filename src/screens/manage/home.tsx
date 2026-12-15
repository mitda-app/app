import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { GAP_TOTAL } from '@convex/lib/placeGaps';
import { CITY_TZ, nightOf } from '@convex/lib/time';
import { Announcement, useAnnouncement } from '@/components/announcement';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ListRow, reviewBadge, Section, SwitchRow } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { hoursLabel } from '@/components/hours';
import { Message } from '@/components/screen-state';
import { StoryCard, type BlobName } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, radius, space, usePoster } from '@/constants/theme';
import { t } from '@/i18n';
import { countText, formatDate, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { offerPauseUntilMorning } from './content/deal';
import { gapLabel } from './gaps';
import { profileDone, stageOf, type Stage } from './journey';
import { Recap, type RecapData } from './recap';
import { factHref } from './facts/model';
import { PlaceFacts } from './facts/place';
import { Actions, Block, Columns, Hero, InfoCard, Page, PageSkeleton, StubRow, useWide } from './page';
import { Counts, HowItWorks, RedemptionList, Signs, useRedemptions } from './redemptions';
import { useVenue } from './venue/shell';

type Home = FunctionReturnType<typeof api.manage.home>;
type Deal = Home['deals'][number];

const HOME_REDEMPTIONS = 5;
// Same night rule as the feed and the server: before 06:00 it is still last night.
const night = (ms: number) => nightOf(ms, CITY_TZ);
/** Where a deal stands in time, for its row: past its last date, not begun, paused until the morning, or behind another deal tonight. */
const dealNote = (d: Deal) =>
  d.phase === 'ended' && d.validToDate != null
    ? t('manage.shell.dealEndedOn', { date: formatDate(d.validToDate) })
    : d.phase === 'upcoming' && d.validFromDate != null
      ? t('manage.shell.dealFrom', { date: formatDate(d.validFromDate) })
      : d.status === 'paused' && d.resumeAt != null
        ? t('manage.shell.dealResumes', { time: formatTime(d.resumeAt) })
        : d.behind
          ? t('manage.shell.dealBehind', { title: d.behind })
          : undefined;
// One place: the Place tab itself. Several: that place's page over it.
const placePath = (places: Home['places'], id: string) => (places.length > 1 ? `place/${id}` : 'place');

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

type Redemptions = ReturnType<typeof useRedemptions> & { data: NonNullable<ReturnType<typeof useRedemptions>['data']> };

/** Today's redemptions as they come in, with the way to all of them. `how`: staff always see how it works; managers only until the first guest has redeemed today. */
function Redeemed({ org, red, how }: { org: string; red: Redemptions; how: boolean }) {
  const router = useRouter();
  const { data, clock, live } = red;
  const more = data.today.length - HOME_REDEMPTIONS;
  return (
    <Block title={t('manage.shell.redemptions.today')}>
      {data.today.length > 0 ? <RedemptionList rows={data.today} clock={clock} live={live?.live} limit={HOME_REDEMPTIONS} /> : null}
      {data.today.length === 0 || how ? <HowItWorks /> : null}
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
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href, { withAnchor: true });
  // The place that needs the most, so the button lands where the work is.
  const open = [...places].sort((a, b) => b.gaps.length - a.gaps.length)[0];
  const gaps = open?.gaps ?? [];
  const profile = stage === 'profile';
  const at = `manage.shell.journey.stage.${stage}`;
  const action =
    profile || (stage === 'hidden' && gaps.length > 0)
      ? {
          label: t('manage.shell.journey.fillProfile'),
          // Straight to the editor of the first thing that is missing ("hoursDays" is the hours fact too).
          onPress: gaps[0] ? () => router.push(factHref('place', open._id, gaps[0].key === 'hoursDays' ? 'hours' : gaps[0].key)) : go(placePath(places, open._id)),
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
      path: open && placePath(places, open._id),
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
    // Last: the link is worth putting in a bio once there is something behind it (docs/tech/PLACE_LINK.md).
    {
      key: 'link',
      done: places.some((p) => p.hasLink),
      hint: t('manage.shell.journey.linkHint'),
      // Before the Place is live too: the page is made now and goes public with the Place (placePage.get `preview`).
      // A Place-Konto without a Place has no page to make: the Place tab says so and how to get one. Never a dead row.
      path: places[0] ? `link/${places[0]._id}` : 'place',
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
            onPress={s.done || !s.path ? undefined : () => router.push(`/manage/${org}/${s.path}` as Href, { withAnchor: true })}
          />
        ))}
      </Section>
    </Block>
  );
}


/** /manage/[org], the tab "Heute". Staff get the sign of the night and today's redemptions, nothing they could not use. */
export function ManageHome({ org }: { org: string }) {
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const { mine, membership, staff } = useVenue(org);
  // Staff can't read the home query (manager and up); admins who aren't members are simply not in the list.
  const home = useQuery(api.manage.home, mine && !staff ? { organizerId: org, now } : 'skip');
  // "Heute" only knows the next 7 days; a first event may be further out. Asked with the page, so nothing arrives late.
  const check = useQuery(api.manage.checklist, mine && !staff ? { organizerId: org, now } : 'skip');
  // "Dein Monat": with the page too, so the card is there on the first frame and nothing below it moves.
  const recap = useQuery(api.recap.forOrganizer, mine && !staff ? { organizerId: org as Id<'organizers'>, now } : 'skip');
  // With the page too: the sign and the numbers sit above tonight's events and must not push them down.
  const red = useRedemptions(org);
  // The scans of the printed signs (door-sign.tsx), one more number tile once there are any.
  const scans = useQuery(api.scans.total, mine && !staff ? { organizerId: org, now } : 'skip');
  // An announcement to venues (docs/tech/ANNOUNCEMENTS.md), with the page too: it sits on top and must not push the rest down.
  const news = useAnnouncement('venues', !!mine && !staff);
  const { data } = red;

  if (membership && staff) {
    return (
      <Page title="">
        <Hero title={membership.name} line={t('manage.shell.status.staff')} />
        {data ? (
          <>
            {red.live ? <Signs signs={red.live.signs} /> : null}
            <Redeemed org={org} red={{ ...red, data }} how />
          </>
        ) : (
          <PageSkeleton />
        )}
      </Page>
    );
  }
  if (!home || !check || !data || recap === undefined || scans === undefined || news === undefined) return <HomeSkeleton />;
  return <Today org={org} now={now} home={home} check={check} red={{ ...red, data }} recap={recap} scans={scans} news={news} />;
}

/**
 * "Heute" for owners and managers, in the two states of the mock-up (docs/design/mockups/admin-rework-2.html, section 5).
 * Still setting up: the next step, the profile as fact cells, what waits with us, "+ Event" / "+ Deal".
 * Running: the sign of the night, the numbers, tonight's events, the deal switches, redemptions as they come in, the month.
 * Mounted once the page has loaded, so it can remember what it opened with.
 */
function Today({ org, now, home, check, red, recap, scans, news }: { org: string; now: number; home: Home; check: Check; red: Redemptions; recap: RecapData | null; scans: number; news: ReturnType<typeof useAnnouncement> }) {
  const router = useRouter();
  const toast = useToast();
  const wide = useWide();
  const unread = useQuery(api.notify.unreadCount) ?? 0;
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

  // What to say once the confirm sheet (a route) is gone again, however it was closed.
  const afterSheet = useRef<{ open: boolean; run: () => void } | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    const wait = afterSheet.current;
    if (!wait) return;
    if (pathname === '/confirm') wait.open = true;
    else if (wait.open) {
      afterSheet.current = null;
      wait.run();
    }
  }, [pathname]);

  const { organizer, events, deals, places } = home;
  // Pages of another tab land over that tab's root, so there is a way back.
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href, { withAnchor: true });

  // The place that needs the most. Its cells stay for this visit when the last gap is filled: a tile never leaves on a save.
  const open = [...places].sort((a, b) => b.gaps.length - a.gaps.length)[0];
  const [profileId] = useState(() => (open && open.gaps.length > 0 ? open._id : null));
  const profile = places.find((p) => p._id === profileId);
  // "Offen bis 6" needs the hours, which only the place's card has. One place: several would need a line each.
  const only = places.length === 1 && places[0].status === 'published' ? places[0] : null;
  const card = useQuery(api.facts.place, only ? { placeId: only._id } : 'skip');

  const tonight = events.filter((e) => night(e.startsAt) === night(now));
  const liveEvents = tonight.filter((e) => e.status === 'published' && !e.review).length;
  // Running = guests get it tonight: not past its last date, not before its first, not behind another deal of the place.
  const liveDeals = deals.filter((d) => d.status === 'active' && !d.review && !d.phase && !d.behind).length;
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
        path: placePath(places, p._id),
      })),
  ];
  const waitingEvents = events.filter((e) => e.review === 'pending');
  const waitingDeals = deals.filter((d) => d.review === 'pending');
  const waitingPlaces = places.filter((p) => p.pendingChange);
  const waiting = waitingEvents.length + waitingDeals.length + waitingPlaces.length;

  // An admin acting as the venue is not the one to onboard.
  const stage = organizer.asAdmin
    ? 'live'
    : stageOf({
        trusted: organizer.trusted,
        places,
        hasContent: check.hasUpcoming || events.length > 0 || deals.length > 0,
        waiting,
      });
  const setup = stage !== 'live';
  const running =
    [
      card?.hours ? hoursLabel(card.hours, now) : null,
      liveEvents > 0 ? t('manage.shell.status.events', { count: liveEvents }) : null,
      liveDeals > 0 ? t('manage.shell.status.deals', { count: liveDeals }) : null,
      rejected.length > 0 ? t('manage.shell.status.attention', { count: rejected.length }) : null,
    ]
      .filter(Boolean)
      .join(' · ') || t('manage.shell.status.quiet');
  const line = setup
    ? t(`manage.shell.home.line.${stage}`, { count: stage === 'profile' ? (open?.gaps.length ?? 0) : stage === 'review' ? waiting : organizer.trustAfter - organizer.approvedCount })
    : organizer.asAdmin
      ? `${running}\n${t('manage.shell.asAdmin', { name: organizer.name })}`
      : running;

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
      const said = () => toast.show(t(`manage.shell.${key}`, { title: d.title }), plain ? { undo } : undefined);
      if (on || !plain || r.status !== 'paused') return said();
      // Paused in one tap; the sheet then offers to have it come back by itself ("Pause bis morgen"). Whatever the
      // answer, the toast with its undo follows once the sheet is gone (under the sheet nobody would see it).
      let until = false;
      afterSheet.current = { open: false, run: () => until || said() };
      offerPauseUntilMorning(d.title, () => {
        until = true;
        void setDealStatus({ organizerId: org, dealId: d._id, status: 'paused', untilMorning: true }).then(
          (x) => (x.resumeAt ? toast.show(t('manage.shell.dealOffUntil', { title: d.title, time: formatTime(x.resumeAt) }), { undo }) : said()),
          fail,
        );
      });
    }, fail);
  };

  // What the venue has to do or wait for, in the order it matters.
  const top = (
    <>
      {setup ? <StatusCard org={org} home={home} stage={stage} waiting={waiting} /> : null}
      {profile ? (
        <Block
          title={t('manage.shell.home.profile')}
          hint={[places.length > 1 ? profile.name : null, profile.gaps.length > 0 ? t('manage.shell.home.profileMissing', { count: profile.gaps.length }) : t('manage.shell.home.profileDone')].filter(Boolean).join(' · ')}
        >
          {/* Each gap is a cell: a tap fills it right here, saved on its own. */}
          <Card>
            <PlaceFacts placeId={profile._id} />
          </Card>
        </Block>
      ) : null}
      {!organizer.trusted && !organizer.asAdmin ? <Journey org={org} home={home} check={check} /> : null}
      {rejected.length > 0 ? (
        // Comes and goes live, as an admin decides.
        <Appear>
          <Block title={t('manage.shell.attention')}>
            {rejected.map((r) => (
              <InfoCard key={r.key} alert icon="warning" title={r.title} body={r.note ?? t('manage.shell.noReason')} action={{ label: t('manage.shell.fix'), onPress: go(r.path) }} />
            ))}
          </Block>
        </Appear>
      ) : null}
      {waiting > 0 ? (
        <Appear>
          <Block title={t('manage.shell.home.waiting')} hint={t('manage.shell.waitingHint')}>
            <Section>
              {waitingEvents.map((e) => (
                <StubRow key={e._id} time={e.startsAt} day title={e.title} subtitle={e.placeName ?? undefined} onPress={go(`event/${e._id}`)} />
              ))}
              {waitingDeals.map((d) => (
                <ListRow key={d._id} icon="deal" title={d.title} subtitle={d.placeName} onPress={go(`deal/${d._id}`)} />
              ))}
              {waitingPlaces.map((p) => (
                <ListRow key={p._id} icon="store" title={p.name} subtitle={t('manage.shell.changePending')} onPress={go(placePath(places, p._id))} />
              ))}
            </Section>
          </Block>
        </Appear>
      ) : null}
    </>
  );

  // For whoever stands behind the bar: only once there is a deal a guest could show.
  const sign =
    deals.length > 0 || red.data.counts.month > 0 || scans > 0 ? (
      <>
        {red.live ? <Signs signs={red.live.signs} /> : null}
        {red.data.counts.month > 0 || scans > 0 ? (
          <Block title={t('manage.shell.redemptions.numbers')}>
            <Counts counts={red.data.counts} scans={scans} />
          </Block>
        ) : null}
      </>
    ) : null;

  const program = (
    <>
      {/* A venue that is still setting up has "+ Event" below instead of an empty evening. */}
      {tonight.length > 0 || !setup ? (
        <Block title={t('manage.shell.home.tonight')}>
          {tonight.length > 0 ? (
            <Section>
              {tonight.map((e) => (
                <StubRow key={e._id} time={e.startsAt} title={e.title} subtitle={e.placeName ?? undefined} badge={reviewBadge(e.review, e.status)} onPress={go(`event/${e._id}`)} />
              ))}
            </Section>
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
      ) : null}
      {deals.length > 0 || !setup ? (
        <Block title={t('manage.shell.deals')}>
          {deals.length > 0 ? (
            <Section>
              {deals.map((d) => (
                <View key={d._id}>
                  {/* Its line changes with the clock and the switch (paused until the morning, ended): it cross-fades. */}
                  <Swap id={dealNote(d) ?? ''}>
                    <ListRow
                      title={d.title}
                      subtitle={[d.placeName, dealNote(d)].filter(Boolean).join(' · ')}
                      badge={d.phase === 'ended' ? { label: t('manage.shell.dealEnded'), tone: 'muted' } : reviewBadge(d.review, d.status)}
                      onPress={go(`deal/${d._id}`)}
                    />
                  </Swap>
                  {/* Waiting for review: nothing to switch until an admin has decided. Ended: it needs a new date first (the row leads there). */}
                  {d.review === 'pending' || d.phase === 'ended' ? null : <SwitchRow label={t('manage.content.active')} accessibilityLabel={d.title} value={d.status === 'active'} onValueChange={(on) => toggle(d, on)} />}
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
      ) : null}
    </>
  );

  const rest = (
    <>
      {deals.length > 0 || red.data.counts.month > 0 ? <Redeemed org={org} red={red} how={false} /> : null}
      {/* The month so far, once the venue is running (docs/tech/MANAGE.md "Free now, paid later"). */}
      {recap && !setup ? <Recap data={recap} noDeal={deals.length === 0} go={go} /> : null}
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
            {/* A Place whose entries we still look at first is not live in a minute (MANAGE.md "Trust and review"). */}
            {t(organizer.trusted || organizer.asAdmin ? 'manage.shell.tonightHint' : 'manage.shell.tonightHintReview')}
          </ThemedText>
          <Actions style={{ paddingTop: space.xs }}>
            <Button variant="tonal" icon="add" label={t('manage.shell.newEvent')} onPress={go('event/new')} style={{ flexGrow: 1 }} />
            <Button variant="tonal" icon="add" label={t('manage.shell.newDeal')} onPress={go('deal/new')} style={{ flexGrow: 1 }} />
          </Actions>
        </View>
      </Block>
    </>
  );

  return (
    // Setting up, the venue's name is the title; running, the page is "Heute" and the name moves into the bar.
    <Page title={setup ? '' : organizer.name} wide>
      <Hero title={setup ? organizer.name : t('manage.shell.tab.today')} line={line}>
        <Button
          variant="tonal"
          icon="bell"
          label={unread > 0 ? t('manage.shell.activityUnread', { n: countText(unread) }) : t('manage.shell.activity')}
          onPress={() => router.push(`/manage/${org}/activity` as Href)}
        />
      </Hero>
      {news ? <Announcement a={news} org={org} /> : null}
      {wide ? (
        <Columns
          left={
            <>
              {top}
              {program}
            </>
          }
          right={
            <>
              {sign}
              {rest}
            </>
          }
        />
      ) : (
        // On the phone the sign and the numbers come before the evening: staff look for them first.
        <>
          {top}
          {sign}
          {program}
          {rest}
        </>
      )}
    </Page>
  );
}
