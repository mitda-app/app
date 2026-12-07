import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect } from 'react';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { endOf } from '@convex/lib/time';
import { AboutText, descriptionFor } from '@/components/about-text';
import { useAddToCalendar } from '@/components/add-to-calendar';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { DealBox, useDealClaim } from '@/components/deal-box';
import { AwarenessCard, FactChips, FactTiles, type TagKey } from '@/components/facts';
import { CancelledLine, DecisionLine, DetailChapter, DetailEyebrow, DetailFooter, DetailMissing, DetailPage, DetailSkeleton, detailStickers, heroOf } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { JsonLd } from '@/components/json-ld';
import { reportItem } from '@/components/legal';
import { LinkRail } from '@/components/link-card';
import { PhotoCredit } from '@/components/media';
import { Appear, Swap } from '@/components/motion';
import { PageTitle } from '@/components/page';
import { ShareButton, useStoryShare } from '@/components/share-button';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useHomeStop } from '@/hooks/use-home';
import { useShareLink } from '@/hooks/use-share-link';
import { useNearText } from '@/hooks/use-near';
import { useSeen } from '@/hooks/use-seen';
import { busyLabel, phaseLabel } from '@/hooks/use-tonight';
import { useNearHint } from '@/hooks/use-visit-hint';
import { t } from '@/i18n';
import { formatDate, formatPrice, formatShort, formatTime, nightKey } from '@/utils/format';
import { useAddToPlan } from '@/utils/add-to-plan';
import { categoryWords } from '@/utils/categories';
import { firstTier } from '@/utils/entry';
import { useRoute } from '@/utils/place-route';
import { useInPlan } from '@/utils/plan-tray';
import { eventLd } from '@/utils/structured-data';
import { bump, learn } from '@/utils/tips';
import { showOnMap } from '@/utils/share';
import { sourceOf } from '@/utils/source';
import { CrewSignal, EventFollowButton, useSignals } from '@/screens/crew';
import { openWhy } from '@/screens/feed/why-sheet';
import { SaveButton, useSave } from '@/screens/list';
import { WayHome } from '@/screens/home';
import { RoundSection } from '@/screens/round';

import { Program } from './program';

export function EventDetail({ id }: { id: string }) {
  const router = useRouter();
  // A round push lands on its event with `?round=` (old builds have no /r route): the round page opens over the event.
  const { round } = useLocalSearchParams<{ round?: string }>();
  useEffect(() => {
    if (!round) return;
    router.setParams({ round: undefined });
    router.push(`/r/${round}` as Href);
  }, [round, router]);
  const event = useQuery(api.events.get, { id });
  // Asked with the page, not a round trip after it: `LinkRail` shares this subscription and has its answer on its first render.
  useQuery(api.links.forItem, { eventId: id });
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
          <DetailMissing />
        ) : (
          <Content event={event} />
        )}
      </Swap>
      {event && <JsonLd data={eventLd(event)} />}
    </>
  );
}

function Content({ event }: { event: NonNullable<FunctionReturnType<typeof api.events.get>> }) {
  const router = useRouter();
  const inPlan = useInPlan(event._id);
  const addToPlan = useAddToPlan();
  const save = useSave({ kind: 'event', id: event._id, name: event.title });
  const { age } = useAge();
  const signals = useSignals();
  const place = event.place;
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

  const price = formatPrice(event);
  // Never the stored value itself ("manual"): a role, the source's name, or nothing (src/utils/source.ts).
  const from = sourceOf(event.source, event.sourceUrl);
  const source = !from ? null : 'name' in from ? from.name : t(from.kind === 'sample' ? 'event.sourceSample' : 'social.crew.organizer');
  const live = !event.cancelled;
  // The deal as this viewer sees it, and its claim: the page's bar and its deal section read the same one.
  const dealClaim = useDealClaim(live ? event.deal : null);
  const brand = useBrand();
  const shareLink = useShareLink();
  const toStory = useStoryShare(`/e/${event._id}`, live ? { kind: 'e', id: event._id } : undefined);
  // The round section's teaser follows what the deal section shows this viewer (docs/tech/AGE.md).
  const deal = event.deal ? dealFor(event.deal, age)?.deal : undefined;
  const tier = deal ? firstTier(deal) : undefined;
  // Social proof is a sticker on the picture; a page without one keeps it in the eyebrow.
  // One label: "Heute was los" (while it is true, docs/tech/HYPE.md "Live signals") before the lasting one.
  const proof = busyLabel(event) ?? (event.proof ? t(`proof.${event.proof}`) : null);
  // The age limits decide whether you can go: plain badges after the fact chips. Categories, the setting and the social
  // proof are in the eyebrow.
  const badges = [
    event.ageMin != null ? t('feed.age', { age: event.ageMin }) : null,
    event.ageMax != null ? t('feed.ageMax', { age: event.ageMax }) : null,
  ].filter((b): b is string => !!b);

  // An event's one tag: good to go to alone, as a place's tag 'solo'.
  const tags: TagKey[] = event.solo ? ['solo'] : [];
  const awareness = event.awareness ?? [];
  const tint = categoryColor(event.categories).soft;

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
            {/* The one filled button of the page: the deal while it can be claimed (owner, 2026-12-01), else the plan,
                which is what the group votes on (PRODUCT §3 P2). Under the deal the plan keeps its icon and sharing goes
                into the menu: the bar holds one filled button and two icons. */}
            {dealClaim?.action ? (
              <>
                <Button icon="deal" label={dealClaim.action.label} style={{ flex: 1 }} onPress={dealClaim.action.onPress} busy={!dealClaim.action.onPress} />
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
            {dealClaim?.action ? null : <ShareButton compact path={`/e/${event._id}`} title={event.title} story={{ kind: 'e', id: event._id }} />}
          </>
        ) : (
          <ShareButton path={`/e/${event._id}`} title={event.title} />
        )
      }
      // The title block wears the category's soft colour; the picture fades into it.
      tint={tint}
      menu={[
        ...(dealClaim?.action ? [{ title: t('action.share'), icon: 'share' as const, onPress: () => void shareLink(`/e/${event._id}`, event.title) }] : []),
        ...(dealClaim?.action && toStory ? [{ title: t('action.shareStory'), icon: 'story' as const, onPress: toStory }] : []),
        ...(place ? [{ title: t('action.showOnMap'), icon: 'map' as const, onPress: () => showOnMap(place) }] : []),
        { title: t('less.mine'), icon: 'minus', onPress: () => openWhy({ item: event }) },
        reportItem('event', event._id, event.title),
      ]}
      head={
        <PageTitle
          title={event.title}
          titleStyle={event.cancelled ? { textDecorationLine: 'line-through' } : undefined}
          eyebrow={
            <>
              <DetailEyebrow badge={event.noImage && live ? proof : null} words={[...categoryWords(event.categories), t(`setting.${event.setting}`)]} />
              {event.cancelled ? <CancelledLine reason={event.cancelReason} /> : null}
            </>
          }>
          {/* The line that decides: when (the whole range over several days), and what it costs. */}
          <DecisionLine parts={[live && phaseLabel(event), days ?`${formatShort(event.startsAt)} – ${formatShort(event.endsAt!)}` : formatShort(event.startsAt), formatPrice(event, true)]} />
          {/* "Is this for me?" before the first scroll: the strongest facts, each opens what it means; the age limits after them. */}
          <FactChips tags={tags} awareness={awareness} extra={badges.length ? badges.map((b) => <Badge key={b} label={b} />) : undefined} />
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
      {/* The page in four chapters, each named by the question it answers (owner, 2026-12-01). An event's when and where
          decide before its vibe, so "Wann und wo" comes second here (third on a place page). */}
      {dealClaim || event.description || (live && event.program.length > 0) ? <DetailChapter title={t('facts.chapter.about')} /> : null}

      {/* The deal is the reason to go as a group: it comes first. */}
      {dealClaim ? <DealBox claim={dealClaim} /> : null}

      {/* The venue's own words: after the reason to go together, before the line-up. */}
      <AboutText text={event.description} alt={event.descriptionAlt} />

      {live && event.program.length > 0 ? <Program slots={event.program} /> : null}

      <DetailChapter title={t('facts.chapter.where')} />

      {/* Each fact carries one action: into the calendar (the date itself is in the deciding line), the place's page, the
          route there, the tickets. */}
      <Section>
        {live && toCalendar ? (
          <ListRow
            icon="calendar"
            title={t('calendar.add')}
            // Over several days the two times alone would read as one evening; the deciding line has the range.
            subtitle={event.endsAt && !days ? `${formatTime(event.startsAt)} – ${formatTime(event.endsAt)}` : undefined}
            accessory="add"
            onPress={toCalendar}
          />
        ) : null}
        {place ? (
          <ListRow
            accessibilityRole="link"
            icon="place"
            title={[place.name, place.town].filter(Boolean).join(' · ')}
            subtitle={place.address}
            onPress={() => router.push({ pathname: '/p/[id]', params: { id: place._id } })}
          />
        ) : null}
        {place && live ? (
          <ListRow
            accessibilityRole="link"
            icon="directions"
            title={t('action.route')}
            // "Eingang Nord · 4 Min. zu Fuß": which way in the distance is to.
            subtitle={[route.gate, near].filter(Boolean).join(' · ') || undefined}
            accessory="external"
            onPress={route.open}
          />
        ) : null}
        {event.ticketUrl && live ? (
          <ListRow
            accessibilityRole="link"
            icon="tickets"
            title={t('event.tickets')}
            subtitle={price ?? undefined}
            accessory="external"
            onPress={() => openBrowserAsync(event.ticketUrl!)}
          />
        ) : null}
        {/* Who puts it on, when that is not simply the place: the one a "Folgen" below may stand for. */}
        {event.organizer ? <ListRow icon="crew" title={event.organizer.name} subtitle={t('social.crew.organizer')} /> : null}
      </Section>

      {/* The page's one "Folgen": the place, the organizer, or a sheet with both (docs/tech/SOCIAL.md "Folgen"). */}
      {live ? <EventFollowButton eventId={event._id} place={place} organizer={event.organizer} style={{ alignSelf: 'flex-start' }} /> : null}

      {/* After the event: the last connection home (docs/tech/TRANSIT.md). Events without an end count as 3 h. */}
      {live && place ? <WayHome from={place} after={endOf(event)} end={event.endsAt ?? undefined} title={event.title} target={`/e/${event._id}`} footerCredit={false} /> : null}

      {tags.length || awareness.length || live ? <DetailChapter title={t('facts.chapter.fit')} /> : null}

      {/* The facts as tiles and awareness as one block; what each means is in the sheet a tap opens. */}
      <FactTiles tags={tags} tint={tint} />
      <AwarenessCard signals={awareness} />

      {/* Going alone or short of people for the deal: groups that take people in (docs/tech/SOCIAL.md). */}
      {live ? <RoundSection eventId={event._id} startsAt={event.startsAt} deal={tier ? { minGroupSize: tier.minGroupSize, perk: tier.perk } : null} /> : null}

      <DetailChapter title={t('facts.chapter.more')} />

      <LinkRail eventId={event._id} />

      <DetailFooter
        rows={[
          event.sourceUrl && source ? (
            <ListRow key="source" accessibilityRole="link" icon="link" title={t('event.source', { source })} accessory="external" href={event.sourceUrl as Href} onPress={() => openBrowserAsync(event.sourceUrl!)} />
          ) : null,
        ]}
        notes={
          <>
            {event.sourceUrl || !source ? null : (
              <ThemedText variant="caption" tone="secondaryLabel">
                {t('event.source', { source })}
              </ThemedText>
            )}
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('event.verified', { date: formatDate(event.verifiedAt) })}
            </ThemedText>
            {event.credit && !event.noImage ? <PhotoCredit credit={event.credit} /> : null}
            {live && place && home ? (
              <ThemedText variant="caption" tone="secondaryLabel">
                {t('home.credit')}
              </ThemedText>
            ) : null}
          </>
        }
      />
    </DetailPage>
  );
}
