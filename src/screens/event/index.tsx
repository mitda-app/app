import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { endOf } from '@convex/lib/time';
import { AboutText, descriptionFor } from '@/components/about-text';
import { useAddToCalendar } from '@/components/add-to-calendar';
import { Button } from '@/components/button';
import { DealBox, useDealClaim } from '@/components/deal-box';
import { FactChips, type TagKey } from '@/components/facts';
import { GuidesOn, GuideTip } from '@/components/guide';
import { CancelledLine, DecisionLine, DetailAction, DetailActions, DetailChapter, DetailEyebrow, DetailFooter, DetailMissing, DetailPage, DetailSkeleton, detailStickers, heroOf, useOpenDetail } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { JsonLd } from '@/components/json-ld';
import { reportItem } from '@/components/legal';
import { LinkRail } from '@/components/link-card';
import { PhotoCredit } from '@/components/media';
import { Appear, Swap } from '@/components/motion';
import { PageTitle } from '@/components/page';
import { ShareButton, useStoryShare } from '@/components/share-button';
import { ShareMenu } from '@/components/share-menu';
import { StubTile } from '@/components/stub-tile';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useEventEntry } from '@/hooks/use-giveaway';
import { useHomeStop } from '@/hooks/use-home';
import { useShareLink } from '@/hooks/use-share-link';
import { useNearText } from '@/hooks/use-near';
import { useNow } from '@/hooks/use-now';
import { useSeen } from '@/hooks/use-seen';
import { busyLabel, phaseLabel } from '@/hooks/use-tonight';
import { useNearHint } from '@/hooks/use-visit-hint';
import { t } from '@/i18n';
import { formatDate, formatDay, formatDayDate, formatDayOfMonth, formatPrice, formatShort, formatTime, nightKey } from '@/utils/format';
import { useAddToPlan } from '@/utils/add-to-plan';
import { categoryWords } from '@/utils/categories';
import { firstTier } from '@/utils/entry';
import { useRoute } from '@/utils/place-route';
import { useInPlan } from '@/utils/plan-tray';
import { eventLd } from '@/utils/structured-data';
import { bump, learn } from '@/utils/tips';
import { pickActions } from '@/utils/detail-actions';
import { showOnMap } from '@/utils/share';
import { sourceOf } from '@/utils/source';
import { CrewSignal, EventFollowButton, useSignals } from '@/screens/crew';
import { openWhy } from '@/screens/feed/why-sheet';
import { GiveawaySection, useEventGiveaway } from '@/screens/giveaway/event';
import { SaveButton, useSave } from '@/screens/list';
import { WayHome } from '@/screens/home';
import { PostRow, PostSheet, usePostEvent } from '@/screens/manage/suggest/post';
import { RoundSection } from '@/screens/round';
import { useHereMenu } from '@/screens/here/action';
import { useGoBack } from '@/components/sheet';

import { Program } from './program';

export type EventData = NonNullable<FunctionReturnType<typeof api.events.get>>;

/** `initial`: what the web server read for the first HTML (the route's `loader`), until the live query answers; null there is "not known". */
export function EventDetail({ id, initial }: { id: string; initial?: EventData | null }) {
  const router = useRouter();
  // A round push lands on its event with `?round=` (old builds have no /r route): the round page opens over the event.
  const { round } = useLocalSearchParams<{ round?: string }>();
  useEffect(() => {
    if (!round) return;
    router.setParams({ round: undefined });
    router.push(`/r/${round}` as Href);
  }, [round, router]);
  const live = useQuery(api.events.get, { id });
  const event = live === undefined ? (initial ?? undefined) : live;
  // Asked with the page, not a round trip after it: `LinkRail` shares this subscription and has its answer on its first render.
  useQuery(api.links.forItem, { eventId: id });
  useEventEntry(id); // the same for its giveaway
  useSeen(event?._id);
  // Counts events opened, for the long-press peek tip on the feed's lead card (`PEEK_AFTER`).
  useEffect(() => {
    bump('peek');
  }, [id]);
  // The skeleton fades into the page, never a blink (MOTION.md §3).
  // The schema.org data sits beside `Swap`, which takes one child (docs/tech/SEO.md).
  return (
    <>
      <Swap id={event === undefined ? 'loading' : event ? 'event' : 'missing'} style={{ flex: 1 }}>
        {event === undefined ? (
          <DetailSkeleton />
        ) : !event ? (
          <DetailMissing title={t('common.goneEvent')} />
        ) : (
          <Content event={event} />
        )}
      </Swap>
      {event && <JsonLd data={eventLd(event)} />}
    </>
  );
}

/**
 * "Weitere Termine": the event's other dates (convex/lib/dates.ts), one row per day with its times; a tap opens that
 * date's page, which is the one people plan. What is over is gone; with none left the chapter goes too.
 */
function MoreDates({ dates, categories }: { dates: { _id: string; startsAt: number }[] | undefined; categories: string[] }) {
  const open = useOpenDetail();
  const now = useNow();
  const days = new Map<string, { _id: string; startsAt: number }[]>();
  for (const d of [...(dates ?? [])].filter((d) => d.startsAt > now).sort((a, b) => a.startsAt - b.startsAt)) days.set(formatDate(d.startsAt), [...(days.get(formatDate(d.startsAt)) ?? []), d]);
  if (!days.size) return null;
  return (
    <>
      <DetailChapter title={t('facts.chapter.dates')} />
      <Section tiles>
        {[...days.values()].map((day) => (
          <ListRow
            key={day[0]._id}
            accessibilityRole="link"
            leading={<StubTile caption={formatDay(day[0].startsAt)} big={formatDayOfMonth(day[0].startsAt)} color={categoryColor(categories).soft} />}
            title={formatDayDate(day[0].startsAt)}
            subtitle={day.map((d) => formatTime(d.startsAt)).join(` ${t('feed.alsoAnd')} `)}
            onPress={() => open('e', day[0]._id)}
          />
        ))}
      </Section>
    </>
  );
}

// shortcut: busyLabel reads the clock itself; the `clock` arg only makes the compiler run it again each minute
// (it caches a call on its args). Drop this once busyLabel takes a `now`, as phaseLabel does.
const busyAt = (item: { tonightUntil?: number | null }, _clock: number) => busyLabel(item);

function Content({ event }: { event: EventData }) {
  const open = useOpenDetail();
  const goBack = useGoBack();
  const inPlan = useInPlan(event._id);
  const addToPlan = useAddToPlan();
  const save = useSave({ kind: 'event', id: event._id, name: event.title });
  const { age } = useAge();
  const signals = useSignals();
  const place = event.place;
  // "Text zum Posten", for the event's own team: guests see the page and its menu as ever.
  const post = usePostEvent(event._id);
  const [posting, setPosting] = useState(false);
  const near = useNearText(place);
  // The transit data credit only once the way home can show a connection (a home is set).
  const { home } = useHomeStop();
  // "Wie war's?" (docs/tech/VISITS.md): at the place while it runs is a sign of having been there. Never asks for the location.
  useNearHint(event);
  const route = useRoute(place);
  // Over several days: it ends on a later date and a later night (a club night into the morning is one night).
  const days = event.endsAt != null && formatDate(event.endsAt) !== formatDate(event.startsAt) && nightKey(event.endsAt - 1) !== nightKey(event.startsAt);
  const toCalendar = useAddToCalendar({
    id: event._id,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: place ? `${place.name}, ${place.address}` : undefined,
    description: descriptionFor(event.description, event.descriptionAlt),
  });

  // Never the stored value itself ("manual"): a role, the source's name, or nothing (src/utils/source.ts).
  const from = sourceOf(event.source, event.sourceUrl);
  const source = !from ? null : 'name' in from ? from.name : t(from.kind === 'sample' ? 'event.sourceSample' : 'social.crew.organizer');
  const live = !event.cancelled;
  // The deal as this viewer sees it, and its claim: the page's bar and its deal section read the same one.
  const dealClaim = useDealClaim(live ? event.deal : null);
  // An open giveaway ends before the deal does, so it has the bar until the viewer is in; the deal's claim then stands in its own section.
  const giveaway = useEventGiveaway(event, live);
  const main = giveaway.action ? { icon: 'tickets' as const, ...giveaway.action } : dealClaim?.action ? { icon: 'deal' as const, ...dealClaim.action, busy: !dealClaim.action.onPress } : null;
  const brand = useBrand();
  const shareLink = useShareLink();
  const toStory = useStoryShare(`/e/${event._id}`, live ? { kind: 'e', id: event._id } : undefined);
  // The round section's teaser follows what the deal section shows this viewer (docs/tech/AGE.md).
  const deal = event.deal ? dealFor(event.deal, age)?.deal : undefined;
  const tier = deal ? firstTier(deal) : undefined;
  // Social proof is a sticker on the picture; a page without one keeps it in the eyebrow.
  // One label: "Heute was los" (while it is true, docs/tech/HYPE.md "Live signals") before the lasting one.
  // A moving clock, so the live labels ("Heute was los", "Gleich los") turn over on a page left open.
  const clock = useNow();
  const proof = busyAt(event, clock) ?? (event.proof ? t(`proof.${event.proof}`) : null);
  // The age limits decide whether you can go: they close the eyebrow ("Party · Drinnen · ab 18").
  const ages = [event.ageMin != null ? t('feed.age', { age: event.ageMin }) : null, event.ageMax != null ? t('feed.ageMax', { age: event.ageMax }) : null].filter((b): b is string => !!b);

  // An event's one tag: good to go to alone, as a place's tag 'solo'.
  const tags: TagKey[] = event.solo ? ['solo'] : [];
  const awareness = event.awareness ?? [];
  const tint = categoryColor(event.categories).soft;
  const share = () => void shareLink(`/e/${event._id}`, event.title);
  // The quick actions under the title, in their fixed places (owner, 2026-12-09): Route · Folgen · Tickets, else
  // Kalender · Teilen. The same order as a place page; one that is missing closes up. With tickets the calendar is in
  // the menu. Only Teilen left (no place, nobody to follow): no row, the bar keeps it.
  // No tickets left online (its Place says so): the shop's tile gives way to the calendar.
  const acts = live ? pickActions([place && 'route', (place || event.organizer) && 'follow', event.ticketUrl && !event.tickets ? 'tickets' : toCalendar && 'calendar', 'share']) : [];
  const where = place || event.organizer;
  // "Verwalten" for admins and its own team (src/screens/here); nothing for guests. Binned or hidden, the page leaves.
  const here = useHereMenu({ kind: 'event', id: event._id, title: event.title, series: event.series, deal: event.deal && { id: event.deal._id, title: event.deal.title }, onGone: goBack });
  const about = event.description || tags.length || awareness.length || (live && event.program.length > 0);

  return (
    <DetailPage
      title={event.title}
      {...heroOf('event', event, true)}
      sticker={live ? detailStickers(proof) : null}
      // Double tap only ever saves; on a saved entry it just pops the mark.
      onDoubleTap={() => {
        learn('doubleTap');
        if (!save.saved) save.press();
      }}
      bar={
        live ? (
          <>
            {/* The one filled button of the page: an open giveaway, else the deal while it can be claimed (owner, 2026-12-01), else the plan,
                which is what the group votes on (PRODUCT §3 P2). Under these the plan keeps its icon and sharing goes
                into the menu: the bar holds one filled button and two icons. */}
            {main ? (
              <>
                <Button icon={main.icon} label={main.label} style={{ flex: 1 }} onPress={main.onPress} busy={main.busy} />
                <IconButton
                  icon={inPlan ? 'inPlan' : 'addToPlan'}
                  label={inPlan ? t('plan.inPlan') : t('plan.add')}
                  iconSize="body"
                  color={inPlan ? brand.selected : undefined}
                  accessibilityState={{ checked: inPlan }}
                  onPress={() => addToPlan(event._id)}
                />
              </>
            ) : (
              <Button
                icon={inPlan ? 'inPlan' : 'addToPlan'}
                label={inPlan ? t('plan.inPlan') : t('plan.add')}
                accessibilityState={{ checked: inPlan }}
                style={{ flex: 1 }}
                onPress={() => addToPlan(event._id)}
              />
            )}
            <SaveButton kind="event" id={event._id} name={event.title} />
            {/* Sharing is a quick action; without that row it stays here (or in the menu under a deal or a giveaway). */}
            {main || acts.length ? null : <ShareButton compact path={`/e/${event._id}`} title={event.title} story={{ kind: 'e', id: event._id }} />}
          </>
        ) : (
          <ShareButton path={`/e/${event._id}`} title={event.title} />
        )
      }
      // The title block wears the category's soft colour; the picture fades into it.
      tint={tint}
      menu={[
        ...here,
        ...(main && !acts.length ? [{ title: t('action.share'), icon: 'share' as const, onPress: share }] : []),
        ...(main && !acts.length && toStory ? [{ title: t('action.shareStory'), icon: 'story' as const, onPress: toStory }] : []),
        ...(live && toCalendar && !acts.includes('calendar') ? [{ title: t('calendar.add'), icon: 'calendar' as const, onPress: toCalendar }] : []),
        ...(place ? [{ title: t('action.showOnMap'), icon: 'map' as const, onPress: () => showOnMap(place) }] : []),
        { title: t('less.mine'), icon: 'minus', onPress: () => openWhy({ item: event }) },
        reportItem('event', event._id, event.title),
      ]}
      head={
        <PageTitle
          fit
          title={event.title}
          subtitle={event.subtitle ?? undefined}
          titleStyle={event.cancelled ? { textDecorationLine: 'line-through' } : undefined}
          eyebrow={
            <>
              <DetailEyebrow badge={event.noImage && live ? proof : null} words={[...categoryWords(event.categories), t(`setting.${event.setting}`), ...ages]} />
              {event.cancelled ? <CancelledLine reason={event.cancelReason} /> : null}
            </>
          }>
          {/* The line that decides: when (the whole range over several days), and what it costs. */}
          <DecisionLine parts={[live && phaseLabel(event, clock), days ? `${formatShort(event.startsAt)} – ${formatShort(event.endsAt!)}` : event.endsAt && live ? `${formatShort(event.startsAt)} – ${formatTime(event.endsAt)}` : formatShort(event.startsAt), formatPrice(event, true)]} />
          {/* There with the page it is just there; arriving after it, it fades in and the title block grows on a spring. */}
          <LayoutAnimationConfig skipEntering>
            {signals.events[event._id]?.length ? (
              <Appear>
                <CrewSignal names={signals.events[event._id]} />
              </Appear>
            ) : null}
          </LayoutAnimationConfig>
        </PageTitle>
      }>
      {/* The page in the order a person decides (owner, 2026-12-09): what to do with it, the deal, the evening itself,
          the way there and home, then what others wrote. A chapter with nothing in it is left out with its title. */}
      <DetailActions>
        {acts.map((act) =>
          act === 'calendar' ? (
            <DetailAction key={act} icon="calendar" label={t('calendar.short')} onPress={toCalendar!} />
          ) : act === 'route' ? (
            <DetailAction key={act} link icon="directions" label={t('action.route')} onPress={route.open} />
          ) : act === 'tickets' ? (
            <DetailAction key={act} link icon="tickets" label={t('event.tickets')} onPress={() => openBrowserAsync(event.ticketUrl!)} />
          ) : act === 'follow' ? (
            // The page's one "Folgen": the place, the organizer, or a sheet with both (docs/tech/SOCIAL.md "Folgen").
            <EventFollowButton
              key={act}
              eventId={event._id}
              place={place}
              organizer={event.organizer}
              render={(following, onPress) => (
                <DetailAction icon={following ? 'following' : 'follow'} label={t(following ? 'social.crew.followed' : 'social.crew.follow')} checked={following} onPress={onPress} />
              )}
            />
          ) : toStory || post ? (
            // Instagram can take a story: the tile opens the platform's menu, the link or the story (owner, 2026-12-09). Its team also gets the text to post.
            <ShareMenu key={act} stretch onLink={share} onStory={toStory} onText={post ? () => setPosting(true) : undefined} trigger={(onPress) => <DetailAction icon="share" label={t('action.share')} onPress={onPress} />} />
          ) : (
            <DetailAction key={act} icon="share" label={t('action.share')} onPress={share} />
          ),
        )}
      </DetailActions>

      {/* The house's one line on the evening, right where the page is decided (docs/tech/GUIDES.md). */}
      {live && event.tip ? <GuideTip tip={event.tip} /> : null}

      {live ? <PostRow event={post} onPress={() => setPosting(true)} /> : null}
      {posting && post ? <PostSheet event={post} onClose={() => setPosting(false)} /> : null}

      {/* Something to win, or how my own entry stands: it runs out first, so it stands first. */}
      {giveaway.g ? <GiveawaySection g={giveaway.g} now={giveaway.now} /> : null}

      {/* The deal is the reason to go as a group: the page's one coloured block, before any chapter. */}
      {dealClaim ? <DealBox claim={dealClaim} inline={!!giveaway.action} /> : null}

      {about ? <DetailChapter title={t('facts.chapter.evening')} /> : null}

      {/* The venue's own words, then the facts once, as chips that open what they mean. */}
      <AboutText text={event.description} alt={event.descriptionAlt} />
      <FactChips tags={tags} awareness={awareness} />

      {live && event.program.length > 0 ? <Program slots={event.program} /> : null}

      {/* Going alone or short of people for the deal: groups that take people in (docs/tech/SOCIAL.md). */}
      {live ? <RoundSection eventId={event._id} startsAt={event.startsAt} deal={tier ? { minGroupSize: tier.minGroupSize, perk: tier.perk } : null} /> : null}

      {/* When you can go decides before how you get there (mock-up termine.html). */}
      <MoreDates dates={event.dates} categories={event.categories} />

      {where ? <DetailChapter title={t('facts.chapter.way')} /> : null}

      {/* Where it is and who puts it on. Route, tickets and the calendar are quick actions above. */}
      {where ? (
        <Section tiles>
          {place ? (
            <ListRow
              accessibilityRole="link"
              icon="place"
              title={[place.name, place.town].filter(Boolean).join(' · ')}
              // "Moritzstraße 20 · Eingang Nord · 4 Min. zu Fuß": where, which way in, how far.
              subtitle={[place.address, live && route.gate, live && near].filter(Boolean).join(' · ')}
              onPress={() => open('p', place._id)}
            />
          ) : null}
          {/* Who puts it on, when that is not simply the place: the one a "Folgen" may stand for. */}
          {event.organizer ? <ListRow icon="crew" title={event.organizer.name} subtitle={t('social.crew.organizer')} /> : null}
        </Section>
      ) : null}

      {/* After the event: the last connection home (docs/tech/TRANSIT.md). Events without an end count as 3 h. */}
      {live && place ? <WayHome chapter from={place} after={endOf(event)} end={event.endsAt ?? undefined} title={event.title} target={`/e/${event._id}`} footerCredit={false} /> : null}

      {/* "Steht auf": the curated lists that hold it. */}
      <GuidesOn kind="event" id={event._id} />

      <LinkRail eventId={event._id} />

      <DetailFooter>
        {/* The source is small print (owner, 2026-12-09): a quiet text link when it has a page, else a line. */}
        {event.sourceUrl && source ? (
          <Button
            variant="plain"
            tone="secondaryLabel"
            accessibilityRole="link"
            label={t('event.source', { source })}
            href={event.sourceUrl as Href}
            onPress={() => openBrowserAsync(event.sourceUrl!)}
            // Plain has no capsule, so no capsule padding: it lines up with the lines below.
            style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
          />
        ) : source ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('event.source', { source })}
          </ThemedText>
        ) : null}
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('event.verified', { date: formatDate(event.verifiedAt) })}
        </ThemedText>
        {event.credit && !event.noImage ? <PhotoCredit credit={event.credit} /> : null}
        {live && place && home ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('home.credit')}
          </ThemedText>
        ) : null}
      </DetailFooter>
    </DetailPage>
  );
}
