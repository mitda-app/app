import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { profileDone, stageOf, type Stage } from '@convex/lib/journey';
import { freeEvening, resting } from '@convex/lib/nudges';
import { GAP_TOTAL } from '@convex/lib/placeGaps';
import { CITY_TZ, DAY, MIN, nightOf, wallClock } from '@convex/lib/time';
import { Announcement, useAnnouncement } from '@/components/announcement';
import { Button } from '@/components/button';
import { CampaignLogo } from '@/components/campaign';
import { DealMark } from '@/components/deal-box';
import { ListRow, reviewBadge, Section } from '@/components/form';
import { Appear, Fold, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { StoryCard, type BlobName } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space, usePoster } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { firstName, useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDate, formatDayLong } from '@/utils/format';
import { nightDay, toYmd } from '@/utils/manage-dates';

import { CampaignJoin, type Offer } from './campaign-join';
import { factHref } from './facts/model';
import { gapLabel } from './gaps';
import { DoorRow, StaffDoors } from './giveaway/row';
import { useDoors } from './giveaway/use';
import { ManageBar } from './guided/bar';
import { Crowd } from './guided/crowd';
import { runs } from './guided/deals';
import { setLarge, useLarge } from './guided/device';
import { greetingOf } from './guided/model';
import { Tasks, type Task } from './guided/tasks';
import { AllDone, RepeatCard, useLater } from './guided/tips';
import { rangesText } from './hours';
import { Actions, Block, Columns, Hero, InfoCard, Page, PageSkeleton, StubRow, ThumbIcon } from './page';
import type { RecapData } from './recap';
import { PageDraft, readable } from './suggest/draft';
import { TipCard, tipHref } from './suggest/tip';
import { TonightSheet } from './today-hours';
import { useVenue } from './venue/shell';
import { TermsCard } from './venue/terms';

type Home = FunctionReturnType<typeof api.manage.home>;
type Past = FunctionReturnType<typeof api.manage.events>;

// Same night rule as the feed and the server: before 06:00 it is still last night.
const night = (ms: number) => nightOf(ms, CITY_TZ);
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
  // The bar counts the steps under it, so the first one is done from the start (PSYCHOLOGY.md G1). How far the trust is says the card above.
  const done = steps.filter((s) => s.done).length;
  return (
    <Block
      title={t('manage.shell.journey.title')}
      hint={t('manage.guided.start.progress', { done, total: steps.length })}
    >
      <View style={{ flexDirection: 'row', gap: space.xs }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: steps.length }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: space.xs,
              borderRadius: radius.full,
              backgroundColor: i < done ? colors.label : colors.fill,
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

/**
 * /manage/[org], the tab "Heute" (docs/tech/MANAGE.md "Guided"). Staff get the bar's page (./guided/bar.tsx) and tonight's
 * door lists, nothing they could not use. `show`: the button "Zeig's mir" points at (./guided/help.tsx).
 */
export function ManageHome({ org, show }: { org: string; show?: string }) {
  // The clock moves on with the open page in quarter hours (tonight turns into tomorrow); `useKept` holds the last
  // answers while the next ones come, so nothing falls back to the skeleton.
  const now = queryClock(useNow(MIN), 15 * MIN);
  const { mine, membership, staff } = useVenue(org);
  const asked = mine && !staff ? { organizerId: org, now } : 'skip';
  // Staff can't read the home query (manager and up); admins who aren't members are simply not in the list.
  const home = useKept(useQuery(api.manage.home, asked), org);
  // "Heute" only knows the next 7 days; a first event may be further out. Asked with the page, so nothing arrives late.
  const check = useKept(useQuery(api.manage.checklist, asked), org);
  // The month's groups, and what finished months had: with the page too, so the crowd is there on the first frame.
  const recap = useKept(useQuery(api.recap.forOrganizer, asked === 'skip' ? 'skip' : { organizerId: org as Id<'organizers'>, now }), org);
  const months = useKept(useQuery(api.recap.months, asked === 'skip' ? 'skip' : { organizerId: org as Id<'organizers'> }), org);
  // What ran in the last weeks: an empty evening is offered it again.
  const past = useKept(useQuery(api.manage.events, asked === 'skip' ? 'skip' : { ...asked, scope: 'past' }), org);
  // An announcement to venues (docs/tech/ANNOUNCEMENTS.md), with the page too: it sits on top and must not push the rest down.
  const news = useAnnouncement('venues', !!mine && !staff);
  // The brands' campaigns (convex/campaigns.ts), with the page too: the offer sits on top. Empty while we run none.
  const offers = useKept(useQuery(api.campaigns.offers, asked), org);

  if (membership && staff) {
    return (
      <ManageBar org={org}>
        <StaffDoors org={org} now={now} />
      </ManageBar>
    );
  }
  if (!home || !check || recap === undefined || !months || !past || news === undefined || !offers) return <HomeSkeleton />;
  const best = Math.max(0, ...months.filter((m) => m.final).map((m) => m.groups));
  return <Today org={org} now={now} home={home} check={check} recap={recap} best={best} past={past} news={news} offers={offers} show={show} />;
}

type Props = { org: string; now: number; home: Home; check: Check; recap: RecapData | null; best: number; past: Past; news: ReturnType<typeof useAnnouncement>; offers: Offer[]; show?: string };

/**
 * "Heute" for owners and managers (mock-up docs/design/mockups/mein-place-rework-3.html): one card with the one thing
 * that matters now, the four things people come for, tonight, and the month's groups. While setting up the card is the
 * next step, with the whole way under it. Mounted once the page has loaded.
 */
function Today({ org, now, home, check, recap, best, past, news, offers, show }: Props) {
  const router = useRouter();
  const { organizer, events, deals, places } = home;
  const { membership } = useVenue(org);
  const name = firstName(useMe()?.name);
  const large = useLarge();
  // The campaign whose join sheet is open, as it was when it opened: joining takes the offer off the page.
  const [joining, setJoining] = useState<Offer>();
  // The Place whose hours of tonight are being changed; 'pick': there are several, which one?
  const [hours, setHours] = useState<string>();
  // Pages of another tab land over that tab's root, so there is a way back.
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href, { withAnchor: true });

  const only = places.length === 1 && places[0].status === 'published' ? places[0] : null;
  const today = night(now);
  const tonight = events.filter((e) => night(e.startsAt) === today && e.status !== 'cancelled');
  // The winners of tonight's giveaway: whoever stands at the door gets to their list from the event's own row.
  const doors = useDoors(org, now);
  const running = deals.filter(runs);
  const rejected = [
    ...events.filter((e) => e.review === 'rejected').map((e) => ({ key: e._id as string, title: e.title, note: e.reviewNote, path: `event/${e._id}` })),
    ...deals.filter((d) => d.review === 'rejected').map((d) => ({ key: d._id as string, title: d.title, note: d.reviewNote, path: `deal/${d._id}` })),
    // A place keeps the reason of its last rejected name/address change until the next change.
    ...places.filter((p) => p.reviewNote && !p.pendingChange).map((p) => ({ key: p._id as string, title: p.name, note: p.reviewNote, path: placePath(places, p._id) })),
  ];
  const waitingEvents = events.filter((e) => e.review === 'pending');
  const waitingDeals = deals.filter((d) => d.review === 'pending');
  const waitingPlaces = places.filter((p) => p.pendingChange);
  const waiting = waitingEvents.length + waitingDeals.length + waitingPlaces.length;

  // An admin acting as the venue is not the one to onboard.
  const stage = organizer.asAdmin ? 'live' : stageOf({ trusted: organizer.trusted, places, hasContent: check.hasUpcoming || events.length > 0 || deals.length > 0, waiting });
  const setup = stage !== 'live';
  const open = offers.filter((o) => o.places.length > 0);

  // One card, never a stack: the next setup step, what we sent back, a brand's offer, an evening to fill, a deal tip, or that all is done.
  const free = !setup && rejected.length === 0 && open.length === 0;
  const tomorrow = now + DAY;
  const gap = !free || resting(organizer.rests?.gap, now) ? null : tonight.length === 0 ? ('tonight' as const) : events.some((e) => night(e.startsAt) === night(tomorrow)) ? null : ('tomorrow' as const);
  const repeat = free && !resting(organizer.rests?.repeat, now) ? freeEvening(past, events, now, CITY_TZ) : null;
  const gapLater = useLater(org, 'gap');
  const poster = usePoster();
  // convex/dealTip.ts says when.
  const tip = useQuery(api.dealTip.current, only && free && !repeat && !gap ? { placeId: only._id, now } : 'skip');

  const h = (key: string) => t(`manage.guided.hello.${key}`);
  const hello = h(greetingOf(wallClock(now, CITY_TZ).h));
  const title = name && !organizer.asAdmin ? t('manage.guided.hello.named', { hello, name }) : t('manage.guided.hello.plain', { hello });
  const ranges = only?.today.own ?? only?.today.usual;
  const line = organizer.asAdmin ? t('manage.shell.asAdmin', { name: organizer.name }) : [formatDayLong(now), ranges?.length ? t('hours.tonight.open', { times: rangesText(ranges) }) : null].filter(Boolean).join(' · ');

  const publicPlaces = places.filter((p) => p.status === 'published');
  const tasks: Task[] = [
    { key: 'event', icon: 'calendar', family: 'yellow', label: t('manage.guided.tasks.event'), onPress: go('event/new') },
    ...(places.length ? [{ key: 'deal', icon: 'group', family: 'pink', label: t('manage.guided.tasks.deal'), onPress: go('deal/new') } as const, { key: 'phone', icon: 'phone', family: 'blue', label: t('manage.guided.tasks.phone'), onPress: () => router.navigate(`/manage/${org}/bar` as Href) } as const] : []),
    ...(publicPlaces.length ? [{ key: 'hours', icon: 'time', family: 'orange', label: t('manage.guided.tasks.hours'), onPress: () => setHours(publicPlaces.length === 1 ? publicPlaces[0]._id : 'pick') } as const] : []),
  ];
  const hoursOf = publicPlaces.find((p) => p._id === hours);
  const onNow = { events: tonight.filter((e) => e.status === 'published' && !e.review), deals: deals.filter((d) => d.status === 'active' && !d.review && !d.phase) };

  const card = setup ? (
    <StatusCard org={org} home={home} stage={stage} waiting={waiting} />
  ) : rejected.length > 0 ? (
    // Comes and goes live, as an admin decides.
    <Block title={t('manage.shell.attention')}>
      {rejected.map((r) => (
        <InfoCard key={r.key} alert icon="warning" title={r.title} body={r.note ?? t('manage.shell.noReason')} action={{ label: t('manage.shell.fix'), onPress: go(r.path) }} />
      ))}
    </Block>
  ) : open.length > 0 ? (
    open.map((o) => <OfferCard key={o._id} offer={o} onOpen={() => setJoining(o)} />)
  ) : repeat ? (
    <RepeatCard org={org} event={repeat.event} startsAt={repeat.startsAt} onOther={go(`event/new?date=${toYmd(repeat.startsAt)}`)} />
  ) : gap ? (
    <StoryCard crew={['cheeky']} align="start" title={t(`manage.shell.next.${gap}.title`)} body={t(`manage.shell.next.${gap}.body`)}>
      <Actions>
        <Button icon="add" label={t('manage.shell.next.cta')} onPress={go(`event/new?date=${toYmd(gap === 'tonight' ? now : nightDay(tomorrow))}`)} />
        <Button variant="plain" color={poster.fg} label={t('manage.guided.later')} onPress={gapLater} />
      </Actions>
    </StoryCard>
  ) : tip?.card ? (
    <TipCard tip={tip} onTake={() => router.push(tipHref(org, tip), { withAnchor: true })} />
  ) : waiting === 0 ? (
    <AllDone />
  ) : null;
  // The card changes live: it cross-fades to the next one. Its key says which card, not what is in it.
  const which = setup ? 'setup' : rejected.length > 0 ? 'rejected' : open.length > 0 ? 'offer' : repeat ? repeat.event._id : gap ?? (tip?.card ? 'tip' : 'done');

  return (
    <Page title={organizer.name} wide>
      {/* The notices are the bell in the bar (`VenueMenu` `bell`). */}
      <Hero title={title} line={line}>
        <Button variant="tonal" icon="heading" label={t(`manage.guided.text.${large ? 'smaller' : 'bigger'}`)} onPress={() => setLarge(!large)} />
      </Hero>
      {news ? <Announcement a={news} org={org} /> : null}
      {/* Changed Partnerbedingungen within their notice period: only an owner can accept them. */}
      <Fold gap={pageContent.gap}>{membership?.role === 'owner' && membership.terms ? <TermsCard org={org} due={membership.terms} /> : null}</Fold>
      <Swap id={which} style={{ gap: pageContent.gap }}>
        {card}
      </Swap>
      <Block title={t('manage.guided.tasks.title')}>
        <Tasks tasks={tasks} show={show} columns={4} />
      </Block>
      <Columns
        left={
          <>
            {setup ? <Journey org={org} home={home} check={check} /> : null}
            {tonight.length > 0 || running.length > 0 ? (
              <Block title={t('manage.shell.home.tonight')}>
                <Section>
                  {tonight.flatMap((e) => {
                    const door = doors.get(e._id);
                    return [
                      <StubRow key={e._id} time={e.startsAt} title={e.title} subtitle={places.length > 1 ? (e.placeName ?? undefined) : undefined} badge={reviewBadge(e.review, e.status, true, e.publishAt)} onPress={go(`event/${e._id}`)} />,
                      ...(door ? [<DoorRow key={`door-${e._id}`} org={org} eventId={e._id} door={door} />] : []),
                    ];
                  })}
                  {running.map((d) => (
                    <ListRow key={d._id} leading={d.tiers[0] ? <DealMark minGroupSize={d.tiers[0].minGroupSize} /> : undefined} title={d.title} subtitle={d.tiers[0]?.perk} onPress={go('events?tab=deals')} />
                  ))}
                </Section>
              </Block>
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
        }
        // Only once a deal could bring somebody: before that the crowd would be an empty room.
        right={recap && (deals.length > 0 || recap.groups > 0) ? <Crowd data={recap} best={best} onPress={go('redemptions')} /> : null}
      />
      {joining ? <CampaignJoin org={org} offer={joining} onClose={() => setJoining(undefined)} /> : null}
      {hours === 'pick' ? (
        <RouteSheet onClose={() => setHours((x) => (x === 'pick' ? undefined : x))}>
          <Sheet title={t('manage.guided.tasks.hours')}>
            <Section>
              {publicPlaces.map((p) => (
                <ListRow key={p._id} leading={<ThumbIcon icon="store" family="orange" />} title={p.name} onPress={() => setHours(p._id)} />
              ))}
            </Section>
          </Sheet>
        </RouteSheet>
      ) : null}
      {hoursOf ? (
        <TonightSheet org={org} place={hoursOf} events={onNow.events.filter((e) => e.placeId === hoursOf._id)} deals={onNow.deals.filter((d) => d.placeId === hoursOf._id)} onClose={() => setHours(undefined)} />
      ) : null}
    </Page>
  );
}
