import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { profileDone, stageOf, type Stage } from '@convex/lib/journey';
import { GAP_TOTAL } from '@convex/lib/placeGaps';
import { CITY_TZ, MIN, nightOf } from '@convex/lib/time';
import { Announcement, useAnnouncement } from '@/components/announcement';
import { Button } from '@/components/button';
import { CampaignLogo } from '@/components/campaign';
import { Card } from '@/components/card';
import { DealMark } from '@/components/deal-box';
import { ListRow, reviewBadge, Section, SwitchRow } from '@/components/form';
import { Appear, Fold, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { hoursLabel } from '@/components/hours';
import { Message } from '@/components/screen-state';
import { StoryCard, type BlobName } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, radius, space, usePoster } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDate, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { nightDay, toYmd } from '@/utils/manage-dates';
import { errorText } from '@/utils/manage-error';

import { CampaignJoin, type Offer } from './campaign-join';
import { offerPauseUntilMorning } from './content/deal';
import { gapLabel } from './gaps';
import { DoorRow, StaffDoors } from './giveaway/row';
import { useDoors } from './giveaway/use';
import { Recap, type RecapData } from './recap';
import { factHref } from './facts/model';
import { PlaceFacts } from './facts/place';
import { Actions, Block, Columns, Hero, InfoCard, Page, PageSkeleton, StubRow, ThumbIcon, useWide } from './page';
import { Counts, HowItWorks, RedemptionList, Signs, useRedemptions } from './redemptions';
import { PageDraft, readable } from './suggest/draft';
import { TipCard, tipHref } from './suggest/tip';
import { useVenue } from './venue/shell';
import { TonightHours } from './today-hours';
import { TermsCard } from './venue/terms';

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
              leading={<ThumbIcon icon="chart" family="violet" />}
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
  const at = `manage.shell.journey.stage.${stage === 'first' && !open ? 'firstNoPlace' : stage}`;
  const fills = profile || (stage === 'hidden' && gaps.length > 0);
  // The editor of the first thing that is missing ("hoursDays" is the hours fact too).
  const first = gaps[0] && factHref('place', open._id, gaps[0].key === 'hoursDays' ? 'hours' : gaps[0].key);
  // Most of a profile stands on their own website already: that is asked first, "Selbst ausfüllen" is in there.
  const page = useQuery(api.draftPage.get, fills && open ? { placeId: open._id } : 'skip');
  const [drafting, setDrafting] = useState(false);
  const draft = page?.draft;
  // Read already, and waiting for their "Stimmt so": the next step, as soon as nothing else can be read.
  const confirmHours = !draft && !!page?.hoursWait && gaps[0]?.key === 'hours' && !readable(page, gaps);
  const action =
    fills
      ? {
          label: draft ? t(`manage.suggest.page.${draft.reading ? 'openReading' : 'open'}`) : t(confirmHours ? 'manage.suggest.page.confirmHours' : 'manage.shell.journey.fillProfile'),
          onPress: readable(page, gaps) ? () => setDrafting(true) : first ? () => router.push(first) : go(placePath(places, open._id)),
        }
      : stage === 'first' || stage === 'hidden'
        ? { label: t('manage.shell.newEvent'), onPress: go('event/new') }
        : null;
  return (
    // The stage changes live (we publish the place, approve an entry): the card cross-fades to the next one.
    <>
      <Swap id={`${stage}${draft ? (draft.reading ? 'r' : 'd') : confirmHours ? 'h' : ''}`}>
        <StoryCard
          crew={CREW[stage]}
          align="start"
          eyebrow={t(`${at}.eyebrow`, {
            done: profile ? profileDone(gaps) : organizer.approvedCount,
            total: profile ? GAP_TOTAL : organizer.trustAfter,
          })}
          title={t(`${at}.title`)}
          body={draft ? t(`manage.suggest.page.${draft.reading ? 'openReadingLine' : 'openLine'}`) : confirmHours ? t('manage.suggest.page.confirmHoursLine') : t(`${at}.body`, {
            place: open?.name ?? organizer.name,
            gaps: gaps.map(gapLabel).join(', '),
            count: stage === 'review' ? waiting : organizer.trustAfter - organizer.approvedCount,
            total: organizer.trustAfter,
          })}
        >
          {/* One line that never wraps: the step, and the guide right beside it in the poster's own text colour (owner, 2026-12-15: not under it). */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {/* The screen's one brand-filled button while it is there. A deal is in the bar's "+". */}
            {action ? <Button icon={stage === 'first' ? 'add' : undefined} label={action.label} onPress={action.onPress} /> : null}
            {/* Shrinks before it wraps: at large text its label breaks inside, the button stays beside it. */}
            <View style={{ flexShrink: 1 }}>
              <Button variant="plain" color={poster.fg} label={t('manage.shell.journey.guideShort')} onPress={go('guide')} />
            </View>
          </View>
        </StoryCard>
      </Swap>
      {drafting ? <PageDraft placeId={open._id} self={first} onClose={() => setDrafting(false)} /> : null}
    </>
  );
}

/** A brand's campaign this venue can join (convex/campaigns.ts): who pays, what, how the goods arrive, and the way into the join sheet. */
function OfferCard({ offer, onOpen }: { offer: Offer; onOpen: () => void }) {
  const poster = usePoster();
  const { look } = offer;
  return (
    <StoryCard
      crew={['cheering']}
      align="start"
      above={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <CampaignLogo look={look} />
          <ThemedText variant="label" style={{ flexShrink: 1, color: poster.fg }}>
            {t('campaign.join.with', { brand: look.name })}
          </ThemedText>
        </View>
      }
      title={t('campaign.join.title')}
      body={`${t('campaign.join.offer', { brand: look.name, count: offer.minGroupSize, perk: offer.perk })} ${t(`campaign.join.offerGoods.${offer.delivery}`)}`}>
      <Actions>
        <Button label={t('campaign.join.view')} onPress={onOpen} />
      </Actions>
    </StoryCard>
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
      path: places[0] && `link/${places[0]._id}`,
    },
    // An organizer without a Place has no profile, pin, deal or page: only what it can do is a step.
  ].filter((s) => places.length > 0 || s.key === 'accepted' || s.key === 'event');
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
  // The clock moves on with the open page in quarter hours (tonight turns into tomorrow); `useKept` holds the last
  // answers while the next ones come, so nothing falls back to the skeleton.
  const now = queryClock(useNow(MIN), 15 * MIN);
  const { mine, membership, staff } = useVenue(org);
  // Staff can't read the home query (manager and up); admins who aren't members are simply not in the list.
  const home = useKept(useQuery(api.manage.home, mine && !staff ? { organizerId: org, now } : 'skip'), org);
  // "Heute" only knows the next 7 days; a first event may be further out. Asked with the page, so nothing arrives late.
  const check = useKept(useQuery(api.manage.checklist, mine && !staff ? { organizerId: org, now } : 'skip'), org);
  // "Dein Monat": with the page too, so the card is there on the first frame and nothing below it moves.
  const recap = useKept(useQuery(api.recap.forOrganizer, mine && !staff ? { organizerId: org as Id<'organizers'>, now } : 'skip'), org);
  // With the page too: the sign and the numbers sit above tonight's events and must not push them down.
  const red = useRedemptions(org);
  // The scans of the printed signs (door-sign.tsx), one more number tile once there are any.
  const scans = useKept(useQuery(api.scans.total, mine && !staff ? { organizerId: org, now } : 'skip'), org);
  // An announcement to venues (docs/tech/ANNOUNCEMENTS.md), with the page too: it sits on top and must not push the rest down.
  const news = useAnnouncement('venues', !!mine && !staff);
  // The brands' campaigns (convex/campaigns.ts), with the page too: the offer sits on top. Empty while we run none.
  const offers = useKept(useQuery(api.campaigns.offers, mine && !staff ? { organizerId: org, now } : 'skip'), org);
  const { data } = red;

  if (membership && staff) {
    return (
      <Page title="">
        <Hero title={membership.name} line={t('manage.shell.status.staff')} />
        {data ? (
          <>
            {red.live ? <Signs signs={red.live.signs} /> : null}
            <StaffDoors org={org} now={now} />
            <Redeemed org={org} red={{ ...red, data }} how />
          </>
        ) : (
          <PageSkeleton />
        )}
      </Page>
    );
  }
  if (!home || !check || !data || recap === undefined || scans === undefined || news === undefined || !offers) return <HomeSkeleton />;
  return <Today org={org} now={now} home={home} check={check} red={{ ...red, data }} recap={recap} scans={scans} news={news} offers={offers} />;
}

/**
 * "Heute" for owners and managers, in the two states of the mock-up (docs/design/mockups/admin-rework-2.html, section 5).
 * Still setting up: the next step, the profile as fact cells, what waits with us, "+ Event" / "+ Deal".
 * Running: the sign of the night, the numbers, tonight's events, the deal switches, redemptions as they come in, the month.
 * Mounted once the page has loaded, so it can remember what it opened with.
 */
function Today({ org, now, home, check, red, recap, scans, news, offers }: { org: string; now: number; home: Home; check: Check; red: Redemptions; recap: RecapData | null; scans: number; news: ReturnType<typeof useAnnouncement>; offers: Offer[] }) {
  const router = useRouter();
  const toast = useToast();
  const wide = useWide();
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
  const { membership } = useVenue(org);
  // The campaign whose join sheet is open, as it was when it opened: joining takes the offer off the page.
  const [joining, setJoining] = useState<Offer>();
  // A joined campaign's deal: how many of its rounds are gone and whether the goods are there.
  const rounds = new Map(offers.flatMap((o) => o.joined.map((x) => [x.dealId as string, { ...x, total: x.share }] as const)));
  const dealLine = (d: Deal) => {
    const r = rounds.get(d._id);
    return [d.placeName, r ? t('campaign.join.given', { given: r.given, total: r.total }) : null, d.stock ? t(`campaign.join.${d.stock === 'out' ? 'stockOut' : d.stock === 'there' ? 'stockThere' : 'stockOpen'}`) : null, dealNote(d)].filter(Boolean).join(' · ');
  };
  // Pages of another tab land over that tab's root, so there is a way back.
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href, { withAnchor: true });

  // The place that needs the most. Its cells stay for this visit when the last gap is filled: a tile never leaves on a save.
  const open = [...places].sort((a, b) => b.gaps.length - a.gaps.length)[0];
  const [profileId] = useState(() => (open && open.gaps.length > 0 ? open._id : null));
  const profile = places.find((p) => p._id === profileId);
  // "Offen bis 6" needs the hours, which only the place's card has. One place: several would need a line each.
  const only = places.length === 1 && places[0].status === 'published' ? places[0] : null;
  const card = useQuery(api.facts.place, only ? { placeId: only._id } : 'skip');

  const today = night(now);
  const tonight = events.filter((e) => night(e.startsAt) === today);
  // The winners of tonight's giveaway: whoever stands at the door gets to their list from the event's own row.
  const doors = useDoors(org, now);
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
  // Two steps on purpose: with the ternaries inside the `||` the React Compiler skips this whole component.
  const facts = [
    card?.hours ? hoursLabel(card.hours, now) : null,
    liveEvents > 0 ? t('manage.shell.status.events', { count: liveEvents }) : null,
    liveDeals > 0 ? t('manage.shell.status.deals', { count: liveDeals }) : null,
    rejected.length > 0 ? t('manage.shell.status.attention', { count: rejected.length }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const running = facts || t('manage.shell.status.quiet');
  const line = setup
    ? t(`manage.shell.home.line.${stage === 'first' && !open ? 'firstNoPlace' : stage}`, { count: stage === 'profile' ? (open?.gaps.length ?? 0) : stage === 'review' ? waiting : organizer.trustAfter - organizer.approvedCount })
    : organizer.asAdmin
      ? `${running}\n${t('manage.shell.asAdmin', { name: organizer.name })}`
      : running;

  // Running and nothing sent back: the one card on top is the hole in the next two evenings, if there is one.
  const tomorrow = now + 24 * 60 * 60 * 1000;
  const gap = setup || rejected.length > 0 ? null : tonight.length === 0 ? ('tonight' as const) : events.some((e) => night(e.startsAt) === night(tomorrow)) ? null : ('tomorrow' as const);

  // Last in line for the one card: nothing to set up, nothing sent back, both evenings filled (convex/dealTip.ts says when).
  const tip = useQuery(api.dealTip.current, only && !setup && rejected.length === 0 && !gap ? { placeId: only._id, now } : 'skip');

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
      {/* Changed Partnerbedingungen within their notice period: only an owner can accept them. */}
      <Fold gap={pageContent.gap}>
        {membership?.role === 'owner' && membership.terms ? <TermsCard org={org} due={membership.terms} /> : null}
      </Fold>
      {setup ? <StatusCard org={org} home={home} stage={stage} waiting={waiting} /> : null}
      {/* A brand's round the venue can still join: comes when we open a campaign, goes once every Place is in or it is full. */}
      {offers
        .filter((o) => o.places.length > 0)
        .map((o) => (
          <Appear key={o._id}>
            <OfferCard offer={o} onOpen={() => setJoining(o)} />
          </Appear>
        ))}
      {gap ? (
        // Comes and goes live, as events are put in.
        <Appear>
          <StoryCard crew={['cheeky']} align="start" title={t(`manage.shell.next.${gap}.title`)} body={t(`manage.shell.next.${gap}.body`)}>
            <Actions>
              <Button icon="add" label={t('manage.shell.next.cta')} onPress={go(`event/new?date=${toYmd(gap === 'tonight' ? now : nightDay(tomorrow))}`)} />
            </Actions>
          </StoryCard>
        </Appear>
      ) : null}
      <Fold gap={pageContent.gap}>{tip?.card && offers.every((o) => o.places.length === 0) ? <TipCard tip={tip} onTake={() => router.push(tipHref(org, tip), { withAnchor: true })} /> : null}</Fold>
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
                <ListRow key={d._id} leading={d.tiers[0] ? <DealMark minGroupSize={d.tiers[0].minGroupSize} /> : undefined} title={d.title} subtitle={d.placeName} onPress={go(`deal/${d._id}`)} />
              ))}
              {waitingPlaces.map((p) => (
                <ListRow key={p._id} leading={<ThumbIcon icon="store" family="orange" />} title={p.name} subtitle={t('manage.shell.changePending')} onPress={go(placePath(places, p._id))} />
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

  const publicPlaces = places.filter((p) => p.status === 'published');
  const program = (
    <>
      {/* Shut or open longer tonight: one tap away, not behind the hours editor's special days. */}
      {publicPlaces.length > 0 ? (
        <Block title={t('hours.tonight.block')}>
          <TonightHours org={org} places={publicPlaces} events={tonight.filter((e) => e.status === 'published' && !e.review)} deals={deals.filter((d) => d.status === 'active' && !d.review && !d.phase)} />
        </Block>
      ) : null}
      {/* An empty evening is the card on top (`gap`), or the next setup step: never an empty block. */}
      {tonight.length > 0 ? (
        <Block title={t('manage.shell.home.tonight')}>
          <Section>
            {tonight.flatMap((e) => {
              const door = doors.get(e._id);
              return [
                <StubRow key={e._id} time={e.startsAt} title={e.title} subtitle={e.placeName ?? undefined} badge={reviewBadge(e.review, e.status, true, e.publishAt)} onPress={go(`event/${e._id}`)} />,
                ...(door ? [<DoorRow key={`door-${e._id}`} org={org} eventId={e._id} door={door} />] : []),
              ];
            })}
          </Section>
        </Block>
      ) : null}
      {deals.length > 0 || (!setup && places.length > 0) ? (
        <Block title={t('manage.shell.deals')}>
          {deals.length > 0 ? (
            <Section>
              {deals.map((d) => (
                <View key={d._id}>
                  {/* Its line changes with the clock and the switch (paused until the morning, ended) and, for a brand's round, when the goods arrive: it cross-fades. */}
                  <Swap id={`${dealNote(d) ?? ''}${d.stock ?? ''}`}>
                    <ListRow
                      // A brand's round wears the brand's logo, and its line counts the rounds given.
                      leading={d.brand ? <CampaignLogo look={d.brand} size="lg" /> : d.tiers[0] ? <DealMark minGroupSize={d.tiers[0].minGroupSize} /> : undefined}
                      title={d.title}
                      subtitle={dealLine(d)}
                      badge={d.phase === 'ended' ? { label: t('manage.shell.dealEnded'), tone: 'muted' } : reviewBadge(d.review, d.status, !d.phase && !d.behind, d.publishAt)}
                      onPress={go(`deal/${d._id}`)}
                    />
                  </Swap>
                  {/* Waiting for review: nothing to switch until an admin has decided. Ended: it needs a new date first (the row leads there). A brand's round without its goods: the row leads to "Ware ist da". */}
                  {d.review === 'pending' || d.phase === 'ended' || (d.stock && d.stock !== 'there') ? null : <SwitchRow label={t('manage.content.active')} accessibilityLabel={d.title} value={d.status === 'active'} onValueChange={(on) => toggle(d, on)} />}
                </View>
              ))}
            </Section>
          ) : (
            <Message
              icon="cheering-blob"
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
      {recap && !setup ? <Recap data={recap} noDeal={deals.length === 0 && places.length > 0} go={go} /> : null}
      {/* Making something new is the bar's "+" (`VenueMenu`), on every tab. */}
    </>
  );

  return (
    // Setting up, the venue's name is the title; running, the page is "Heute" and the name moves into the bar.
    <Page title={setup ? '' : organizer.name} wide>
      {/* The notices are the bell in the bar (`VenueMenu` `bell`). */}
      <Hero title={setup ? organizer.name : `${t('manage.shell.tab.today')}.`} line={line} />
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
      {joining ? <CampaignJoin org={org} offer={joining} onClose={() => setJoining(undefined)} /> : null}
    </Page>
  );
}
