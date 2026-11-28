import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect } from 'react';
import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { DEFAULT_EVENT_MS } from '@convex/lib/weather';
import { useAddToCalendar } from '@/components/add-to-calendar';
import { AwarenessList } from '@/components/awareness';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { DealBox } from '@/components/deal-box';
import { DecisionLine, DetailEyebrow, DetailFooter, DetailPage, DetailSkeleton } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { JsonLd } from '@/components/json-ld';
import { reportItem } from '@/components/legal';
import { LinkRail } from '@/components/link-card';
import { DealSticker, Media, PhotoCredit, ProofSticker } from '@/components/media';
import { Appear, Swap } from '@/components/motion';
import { PageTitle } from '@/components/page';
import { DetailState } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { categoryColor, colors, detailArt, detailHero, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNear, useNearText } from '@/hooks/use-near';
import { useSeen } from '@/hooks/use-seen';
import { busyLabel, phaseLabel } from '@/hooks/use-tonight';
import { useNearHint } from '@/hooks/use-visit-hint';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { formatDate, formatPrice, formatShort, formatTime, nightKey } from '@/utils/format';
import { entranceFor, onSite, type Site } from '@/utils/near';
import { usePlanTray } from '@/utils/plan-tray';
import { eventLd } from '@/utils/structured-data';
import { bump, learn } from '@/utils/tips';
import { openInMaps, shareLink, showOnMap } from '@/utils/share';
import { CrewSignal, EventFollowButton, useSignals } from '@/screens/crew';
import { addToPlan } from '@/screens/feed/event-card';
import { openWhy } from '@/screens/feed/why-sheet';
import { SaveButton, useSave } from '@/screens/list';
import { WayHome } from '@/screens/home';
import { RoundSection } from '@/screens/round';

import { Program } from './program';

/**
 * "Teilen" on event and place pages: the system share sheet. Where there is none (web without the Share API) the link
 * is copied instead: a toast says so, with the success haptic from `copyLink`.
 */
export function ShareButton({ path, title, compact }: { path: string; title: string; /** The icon alone, next to the page's filled button. */ compact?: boolean }) {
  const toast = useToast();
  const share = async () => {
    if ((await shareLink(path, title)) === 'copied') toast.show(t('action.copied'));
  };
  return compact ? (
    <IconButton icon="share" label={t('action.share')} iconSize="body" onPress={share} />
  ) : (
    <Button variant="tonal" icon="share" label={t('action.share')} style={{ flex: 1 }} onPress={share} />
  );
}

/** The words of an entry's categories, as the cards say them. */
export const categoryWords = (categories: readonly string[]) => categories.map((c) => t(`category.${c as keyof Strings['category']}`, { defaultValue: c }));

/** An entrance by its name, or by its number ("Eingang 2") when it has none. */
export const entranceName = (entrance: { name?: string }, index: number): string => entrance.name || t('place.entrance', { n: index + 1 });

/**
 * The way to a place, on event and place pages. A big site's address doesn't say where its ways in are: with entrances
 * the maps app opens at the one nearest to the viewer (the first one without a position). `gate` names it for the row
 * ("Eingang Nord"), unless there is only one to walk to or the viewer is already on the site.
 */
export function useRoute(place: ({ name: string; address: string } & Site) | null | undefined) {
  const { from } = useNear();
  const gates = place?.entrances ?? [];
  if (!place || !gates.length) return { gate: undefined, open: () => void (place && openInMaps(place.address)) };
  const at = entranceFor(place, from);
  const name = at.name || (gates.length > 1 ? entranceName(at, gates.indexOf(at)) : undefined);
  return {
    gate: from && !from.home && onSite(from, place) ? undefined : name,
    open: () => void openInMaps([place.name, name].filter(Boolean).join(', '), at),
  };
}

export function EventDetail({ id }: { id: string }) {
  const router = useRouter();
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
          <DetailState loading={false} notFound={{ title: t('common.notFound'), back: t('common.back'), onBack: () => router.replace('/') }} />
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
  const inPlan = usePlanTray().includes(event._id);
  const save = useSave({ kind: 'event', id: event._id });
  const { age } = useAge();
  const signals = useSignals();
  const place = event.place;
  const near = useNearText(place);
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
  });

  const price = formatPrice(event);
  const source = event.source === 'sample' ? t('event.sourceSample') : event.source;
  const live = !event.cancelled;
  // The sticker follows what the deal box shows this viewer (docs/tech/AGE.md).
  const deal = event.deal ? dealFor(event.deal, age)?.deal : undefined;
  const tier = deal ? [...deal.tiers].sort((x, y) => x.minGroupSize - y.minGroupSize)[0] : undefined;
  // Social proof is a sticker on the picture; a page without one keeps it in the eyebrow.
  // One label: "Heute was los" (while it is true, docs/tech/HYPE.md "Live signals") before the lasting one.
  const proof = busyLabel(event) ?? (event.proof ? t(`proof.${event.proof}`) : null);
  // Only what decides whether you can go. Categories, the setting and the social proof are in the eyebrow.
  const badges = [
    event.solo ? t('feed.solo') : null,
    event.ageMin != null ? t('feed.age', { age: event.ageMin }) : null,
    event.ageMax != null ? t('feed.ageMax', { age: event.ageMax }) : null,
  ].filter((b): b is string => !!b);

  return (
    <DetailPage
      title={event.title}
      hero={
        event.noImage ? undefined : event.image ? (
          <Media image={event.image} credit={event.credit} kind="event" seed={event._id} categories={event.categories} aspect={detailHero} />
        ) : (
          // No photo: a short band of the category's brand art, so the title is on the first screen.
          <Media image={null} kind="event" seed={event._id} categories={event.categories} aspect={detailArt} dot={false} popMark />
        )
      }
      // A stock photo stays still: the moving layer would crop its credit tag (same shortcut as `LeadCard`).
      still={!!event.image && !!event.credit}
      sticker={
        live && (proof || tier) ? (
          <>
            {proof ? <ProofSticker label={proof} /> : null}
            {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
          </>
        ) : null
      }
      // Double tap only ever saves; on a saved entry it just pops the mark.
      onDoubleTap={() => {
        learn('doubleTap');
        if (!save.saved) save.press();
      }}
      bar={
        live ? (
          <>
            {/* The one filled button of the page, always: the plan is what the group votes on (PRODUCT §3 P2). */}
            <Button
              icon={inPlan ? 'inPlan' : 'addToPlan'}
              label={inPlan ? t('plan.inPlan') : t('plan.add')}
              accessibilityState={{ checked: inPlan }}
              style={{ flex: 1 }}
              onPress={() => addToPlan(event._id)}
            />
            <SaveButton kind="event" id={event._id} />
            <ShareButton compact path={`/e/${event._id}`} title={event.title} />
          </>
        ) : (
          <ShareButton path={`/e/${event._id}`} title={event.title} />
        )
      }
      // The title block wears the category's soft colour; the picture fades into it.
      tint={categoryColor(event.categories).soft}
      menu={[
        ...(place ? [{ title: t('action.showOnMap'), icon: 'map' as const, onPress: () => showOnMap(place) }] : []),
        { title: t('less.mine'), icon: 'minus', onPress: () => openWhy({ item: event }) },
        reportItem('event', event._id),
      ]}
      head={
        <PageTitle
          title={event.title}
          titleStyle={event.cancelled ? { textDecorationLine: 'line-through' } : undefined}
          eyebrow={
            <>
              <DetailEyebrow badge={event.noImage && live ? proof : null} words={[...categoryWords(event.categories), t(`setting.${event.setting}`)]} />
              {event.cancelled ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                  <Icon name="cancelled" size="inline" color={colors.destructive} />
                  <ThemedText variant="label" tone="destructive">
                    {t('event.cancelled')}
                  </ThemedText>
                </View>
              ) : null}
              {event.cancelReason ? (
                <ThemedText variant="subhead" tone="secondaryLabel" selectable>
                  {event.cancelReason}
                </ThemedText>
              ) : null}
            </>
          }>
          {/* The line that decides: when (the whole range over several days), and what it costs. */}
          <DecisionLine parts={[live && phaseLabel(event), days ?`${formatShort(event.startsAt)} – ${formatShort(event.endsAt!)}` : formatShort(event.startsAt), price]} />
          {badges.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
              {badges.map((b) => (
                <Badge key={b} label={b} />
              ))}
            </View>
          ) : null}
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
      {/* The deal is the reason to go as a group: it comes before the facts. */}
      {event.deal && live ? <DealBox deal={event.deal} /> : null}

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

      {live && event.program.length > 0 ? <Program slots={event.program} /> : null}

      {/* Going alone or short of people for the deal: groups that take people in (docs/tech/SOCIAL.md). */}
      {live ? <RoundSection eventId={event._id} startsAt={event.startsAt} deal={tier ? { minGroupSize: tier.minGroupSize, perk: tier.perk } : null} /> : null}

      {/* After the event: the last connection home (docs/tech/TRANSIT.md). Events without an end count as 3 h. */}
      {live && place ? <WayHome from={place} after={event.endsAt ?? event.startsAt + DEFAULT_EVENT_MS} title={event.title} target={`/e/${event._id}`} footerCredit={false} /> : null}

      <LinkRail eventId={event._id} />

      <AwarenessList signals={event.awareness} />

      <DetailFooter
        rows={[
          event.sourceUrl ? (
            <ListRow key="source" accessibilityRole="link" icon="link" title={t('event.source', { source })} accessory="external" onPress={() => openBrowserAsync(event.sourceUrl!)} />
          ) : null,
        ]}
        notes={
          <>
            {event.sourceUrl ? null : (
              <ThemedText variant="caption" tone="secondaryLabel">
                {t('event.source', { source })}
              </ThemedText>
            )}
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('event.verified', { date: formatDate(event.verifiedAt) })}
            </ThemedText>
            {event.credit && !event.noImage ? <PhotoCredit credit={event.credit} /> : null}
            {live && place ? (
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
