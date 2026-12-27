import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { fitsAge } from '@convex/lib/age';
import { AboutText } from '@/components/about-text';
import { Button } from '@/components/button';
import { DealBox, useDealClaim } from '@/components/deal-box';
import { ListRow, Section } from '@/components/form';
import { FactChips, tagKeys } from '@/components/facts';
import { GuidesOn, GuideTip } from '@/components/guide';
import { DecisionLine, DetailAction, DetailActions, DetailChapter, DetailEyebrow, DetailFooter, DetailMissing, DetailPage, DetailSkeleton, detailStickers, heroOf, useOpenDetail } from '@/components/detail';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { JsonLd } from '@/components/json-ld';
import { hoursLabel, useHoursRows } from '@/components/hours';
import { reportItem } from '@/components/legal';
import { LinkRail, openLink } from '@/components/link-card';
import { PhotoCredit } from '@/components/media';
import { Appear, slide, Swap } from '@/components/motion';
import { PageTitle } from '@/components/page';
import { StaggerIn } from '@/components/stagger-in';
import { StubTile } from '@/components/stub-tile';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, colors, unfitOpacity, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useHomeStop } from '@/hooks/use-home';
import { useNearText } from '@/hooks/use-near';
import { useNow } from '@/hooks/use-now';
import { useSeen } from '@/hooks/use-seen';
import { useShareLink } from '@/hooks/use-share-link';
import { busyLabel } from '@/hooks/use-tonight';
import { useGatherStart } from '@/screens/gather/start';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { alsoLine, formatDate, formatDay, formatDayOfMonth, formatPrice, formatPriceLevel, formatRun, formatShort, formatTime } from '@/utils/format';
import { CrewSignal, FollowButton, useSignals } from '@/screens/crew';
import { openWhy } from '@/screens/feed/why-sheet';
import { useHereMenu } from '@/screens/here/action';
import { useGoBack } from '@/components/sheet';
import { WayHome } from '@/screens/home';
import { SaveButton, useSave } from '@/screens/list';
import { PlaceProgramme } from '@/screens/kino/place-programme';
import { useAddToPlan } from '@/utils/add-to-plan';
import { categoryWords } from '@/utils/categories';
import { entranceName, useRoute } from '@/utils/place-route';
import { useInPlan } from '@/utils/plan-tray';
import { placeLd } from '@/utils/structured-data';
import { learn } from '@/utils/tips';
import { pickActions } from '@/utils/detail-actions';
import { openInMaps, showOnMap } from '@/utils/share';

/** One way into a big site: its name, how far it is (once a position is known), and the maps app at that point. */
function EntranceRow({ place, name, at }: { place: string; name: string; at: { lat: number; lng: number } }) {
  const near = useNearText(at);
  return <ListRow accessibilityRole="link" icon="directions" title={name} subtitle={near} accessory="external" onPress={() => openInMaps(`${place}, ${name}`, at)} />;
}

/**
 * "Hinkommen": the address with the route, the hours as one row that unfolds the week (`useHoursRows`). A component of
 * its own because the hours' rows come from a hook, and the page has no place before it loads.
 */
export function WhereSection({ place, onRoute }: { place: Parameters<typeof useHoursRows>[0] & { address: string }; onRoute: () => void }) {
  const hours = useHoursRows(place);
  return (
    <Section tiles>
      <ListRow accessibilityRole="link" icon="place" title={place.address} accessory="external" onPress={onRoute} />
      {hours}
    </Section>
  );
}

export type PlaceData = NonNullable<FunctionReturnType<typeof api.places.get>>;

/** How many of a place's events show before "Alle … Termine" opens the rest. */
const EVENTS_SHOWN = 3;

/**
 * A place's programme as rows: the date as a tile, the time, the price. A long one (a cinema's fortnight) folds like the
 * opening hours: the next few, and one row that opens the rest. Also on the Place's link page (screens/place-link).
 */
export function PlaceEvents({ events: all, onOpen }: { events: PlaceData['events']; onOpen?: () => void }) {
  const open = useOpenDetail();
  const { age } = useAge();
  const [allEvents, setAllEvents] = useState(false);
  const folded = all.length > EVENTS_SHOWN + 1 && !allEvents;
  const events = folded ? all.slice(0, EVENTS_SHOWN) : all;
  return (
    <Animated.View layout={slide}>
      <Section tiles>
        {events.map((e, i) => {
          const fits = fitsAge(e, age);
          const price = formatPrice(e);
          // Simply on (over several days): "bis So" instead of a time, as on the cards.
          const run = formatRun(e);
          return (
            <StaggerIn key={e._id} index={i}>
              {/* Outside the viewer's age: greyed, with the badge saying why (docs/tech/AGE.md). */}
              <View style={fits ? undefined : { opacity: unfitOpacity }}>
                <ListRow
                  accessibilityRole="link"
                  accessibilityLabel={fits ? undefined : [e.title, run ?? formatShort(e.startsAt), t('feed.ageNoFit')].join(', ')}
                  // The date as a tile in the event's category colour; the row says the time.
                  leading={<StubTile caption={formatDay(e.startsAt)} big={formatDayOfMonth(e.startsAt)} color={categoryColor(e.categories).soft} />}
                  meta={run ?? formatTime(e.startsAt)}
                  title={e.title}
                  // One event on several dates once, its later ones quietly under it (mock-up termine.html).
                  subtitle={alsoLine(e.also, e.startsAt) ?? undefined}
                  badges={
                    fits
                      ? undefined
                      : [
                          ...(e.ageMin != null ? [{ label: t('feed.age', { age: e.ageMin }), tone: 'default' as const }] : []),
                          ...(e.ageMax != null ? [{ label: t('feed.ageMax', { age: e.ageMax }), tone: 'default' as const }] : []),
                        ]
                  }
                  trailing={
                    price ? (
                      <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                        {price}
                      </ThemedText>
                    ) : undefined
                  }
                  onPress={() => {
                    onOpen?.();
                    open('e', e._id);
                  }}
                />
              </View>
            </StaggerIn>
          );
        })}
        {/* The same row opens and closes the list, like the hours' week. */}
        {all.length > EVENTS_SHOWN + 1 ? (
          <ListRow
            key="all"
            icon="calendar"
            title={folded ? t('place.allEvents', { count: all.length }) : t('place.fewerEvents')}
            expanded={!folded}
            accessory={null}
            trailing={
              <View style={{ transform: [{ rotate: folded ? '0deg' : '180deg' }] }}>
                <Icon name="chevronDown" size="inline" color={colors.tertiaryLabel} />
              </View>
            }
            onPress={() => setAllEvents(folded)}
          />
        ) : null}
      </Section>
    </Animated.View>
  );
}

// shortcut: busyLabel reads the clock itself; the `clock` arg only makes the compiler run it again each minute
// (it caches a call on its args). Drop this once busyLabel takes a `now`, as phaseLabel does.
const busyAt = (item: { tonightUntil?: number | null }, _clock: number) => busyLabel(item);

/** `initial`: what the web server read for the first HTML (the route's `loader`), until the live query answers; null there is "not known". */
export function PlaceDetail({ id, initial }: { id: string; initial?: PlaceData | null }) {
  const router = useRouter();
  const startGather = useGatherStart();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => queryClock());
  const live = useQuery(api.places.get, { id, now });
  const place = live === undefined ? (initial ?? undefined) : live;
  const claim = useQuery(api.requests.claimState, { placeId: id });
  // Asked with the page, not a round trip after it: `LinkRail` and `FollowButton` share these subscriptions and have
  // their answer on their first render.
  useQuery(api.links.forItem, { placeId: id });
  useQuery(api.follows.state, { placeId: id });
  const signals = useSignals();
  const near = useNearText(place);
  const route = useRoute(place);
  const save = useSave({ kind: 'place', id: place?._id ?? id, name: place?.name });
  const inPlan = useInPlan(place?._id ?? id);
  const addToPlan = useAddToPlan();
  const brand = useBrand();
  const shareLink = useShareLink();
  // The deal as this viewer sees it, and its claim: the page's bar and its deal section read the same one.
  const dealClaim = useDealClaim(place?.deal);
  // The transit data credit only once the way home can show a connection (a home is set).
  const { home } = useHomeStop();
  useSeen(place?._id);
  // A moving clock, so "Offen bis 2" and "Heute was los" turn over on a page left open.
  const clock = useNow();
  // "Verwalten" for admins and its own team (src/screens/here); nothing for guests. Binned or hidden, the page leaves.
  const goBack = useGoBack();
  const here = useHereMenu({ kind: 'place', id, title: place?.name ?? '', deal: place?.deal && { id: place.deal._id, title: place.deal.title }, onGone: goBack });
  // The skeleton fades into the page, never a blink (MOTION.md §3).
  if (!place) {
    return (
      <Swap id={place === undefined ? 'loading' : 'missing'} style={{ flex: 1 }}>
        {place === undefined ? (
          <DetailSkeleton />
        ) : (
          <DetailMissing title={t('common.gonePlace')} />
        )}
      </Swap>
    );
  }

  // Only tags we have words for, in the order the glance strip picks them; unknown tags stay internal.
  const tags = tagKeys(place.tags);
  const awareness = place.awareness ?? [];
  const tint = categoryColor(place.categories).soft;
  // The house's age lock decides whether you get in: it closes the eyebrow, as on an event ("Club · Drinnen · ab 18").
  const ages = [place.ageMin != null ? t('feed.age', { age: place.ageMin }) : null, place.ageMax != null ? t('feed.ageMax', { age: place.ageMax }) : null].filter((b): b is string => !!b);
  // Unknown hours never lead the page, nor "Nur bei Events offen" while there is an event to name: then what is on next decides (events come sorted by start).
  const next = place.events[0];
  // One that is simply on has no start to name: "Läuft bis So".
  const nextRun = next && formatRun(next);
  const lead = place.hours && !(place.hours.eventsOnly && next) ? hoursLabel(place.hours, clock) : nextRun ? `${t('plans.running')} ${nextRun}` : next ? t('place.next', { when: formatShort(next.startsAt) }) : null;
  const gates = place.entrances ?? [];
  // Social proof is a sticker on the picture; a page without one keeps it in the eyebrow.
  // One label: "Heute was los" (while it is true, docs/tech/HYPE.md "Live signals") before the lasting one.
  const proof = busyAt(place, clock) ?? (place.proof ? t(`proof.${place.proof}`) : null);

  const share = () => void shareLink(`/p/${place._id}`, place.name);
  // The quick actions under the title, in their fixed places: Route · Folgen · Website · Teilen, as on an event page.
  const acts = pickActions(['route', 'follow', place.website && 'website', 'share']);
  const tour = place.categories.includes('bar');

  // Same `Swap` as the skeleton's above, so the skeleton fades out as the page fades in.
  return (
    <>
      <Swap id="place" style={{ flex: 1 }}>
        <DetailPage
          // Web: the browser tab reads as the server titled it (src/app/p/[id].tsx).
          title={process.env.EXPO_OS === 'web' ? `${place.name}, ${place.town || DEFAULT_CITY_NAME}` : place.name}
          {...heroOf('place', place, true)}
          sticker={detailStickers(proof)}
          // Double tap only ever saves; on a saved entry it just pops the mark.
          onDoubleTap={() => {
            learn('doubleTap');
            if (!save.saved) save.press();
          }}
          bar={
            <>
              {/* The one filled button of the page: the deal while it can be claimed (owner, 2026-12-01), else the plan,
                  as on an event page (a place can be an option of a plan, docs/tech/SHARING.md "Places in a plan"). The
                  route is a quick action under the title. Under the deal the plan keeps its icon. */}
              {dealClaim?.action ? (
                <>
                  <Button icon="deal" label={dealClaim.action.label} style={{ flex: 1 }} onPress={dealClaim.action.onPress} busy={!dealClaim.action.onPress} />
                  <IconButton
                    icon={inPlan ? 'inPlan' : 'addToPlan'}
                    label={inPlan ? t('plan.inPlan') : t('plan.add')}
                    iconSize="body"
                    color={inPlan ? brand.selected : undefined}
                    accessibilityState={{ checked: inPlan }}
                    onPress={() => addToPlan(place._id, 'place')}
                  />
                </>
              ) : (
                <Button
                  icon={inPlan ? 'inPlan' : 'addToPlan'}
                  label={inPlan ? t('plan.inPlan') : t('plan.add')}
                  accessibilityState={{ checked: inPlan }}
                  style={{ flex: 1 }}
                  onPress={() => addToPlan(place._id, 'place')}
                />
              )}
              <SaveButton kind="place" id={place._id} name={place.name} />
            </>
          }
          // The title block wears the category's soft colour; the picture fades into it.
          tint={tint}
          menu={[
            ...here,
            { title: t('action.showOnMap'), icon: 'map', onPress: () => showOnMap(place) },
            // Kneipentour stays subtle (PRODUCT §7): a menu item on bar pages, no own entry anywhere else.
            ...(tour ? [{ title: t('surprise.makeTour'), icon: 'drop' as const, onPress: () => router.push(`/surprise?tour=1&start=${place._id}` as Href) }] : []),
            { title: t('less.mine'), icon: 'minus', onPress: () => openWhy({ item: { categories: place.categories, place } }) },
            reportItem('place', place._id, place.name),
          ]}
          head={
            <PageTitle
              fit
              title={place.name}
              eyebrow={<DetailEyebrow badge={place.noImage ? proof : null} words={[...categoryWords(place.categories), t(`setting.${place.setting}`), ...ages]} />}>
              {/* The line that decides: open now (or what is on next), where (a town around the city), how far, how dear. */}
              <DecisionLine parts={[lead, place.town, near, formatPriceLevel(place.priceLevel)]} />
              {/* There with the page it is just there; arriving after it, it fades in and the title block grows on a spring. */}
              <LayoutAnimationConfig skipEntering>
                {signals.places[place._id]?.length ? (
                  <Appear>
                    <CrewSignal names={signals.places[place._id]} />
                  </Appear>
                ) : null}
              </LayoutAnimationConfig>
            </PageTitle>
          }>
          {/* The page in the order a person decides (owner, 2026-12-09): what to do with it, the deal, what is on, the
              place itself, the way there and home, then what others wrote. A chapter with nothing in it is left out. */}
          <DetailActions>
            {acts.map((act) =>
              act === 'route' ? (
                <DetailAction key={act} link icon="directions" label={t('action.route')} onPress={route.open} />
              ) : act === 'follow' ? (
                // One push per new event and deal here (docs/tech/SOCIAL.md).
                <FollowButton
                  key={act}
                  placeId={place._id}
                  gateName={place.name}
                  render={(following, onPress) => (
                    <DetailAction icon={following ? 'following' : 'follow'} label={t(following ? 'social.crew.followed' : 'social.crew.follow')} checked={following} onPress={onPress} />
                  )}
                />
              ) : act === 'website' ? (
                <DetailAction key={act} link icon="link" label={t('action.website')} onPress={() => openLink({ url: place.website!, platform: 'web' })} />
              ) : (
                <DetailAction key={act} icon="share" label={t('action.share')} onPress={share} />
              ),
            )}
          </DetailActions>

          {/* The house's one line on the place, right where the page is decided (docs/tech/GUIDES.md). */}
          {place.tip ? <GuideTip tip={place.tip} /> : null}

          {/* The deal: the page's one coloured block, before any chapter. */}
          {dealClaim ? <DealBox claim={dealClaim} /> : null}

          {/* "Hierher einladen" (docs/tech/INVITATIONS.md): where one thinks of the group, with this Place filled in. */}
          <Section tiles>
            <ListRow icon="group" title={t('gather.here')} subtitle={t(dealClaim ? 'gather.hereHint' : 'gather.hereHintPlain')} onPress={() => startGather(`place=${place._id}&placeName=${encodeURIComponent(place.name)}`)} />
          </Section>

          {/* What is on here: it is why most people open a place. Nothing on: no chapter, never a header over a void. */}
          {/* A cinema's films of the day, a chapter of its own; nothing for any other place (src/screens/kino/place-programme.tsx). */}
          {place.categories.includes('film') ? <PlaceProgramme placeId={place._id} /> : null}
          {place.events.length ? <DetailChapter title={t('facts.chapter.on')} /> : null}
          {place.events.length ? <PlaceEvents events={place.events} /> : null}

          {place.description || tags.length || awareness.length ? <DetailChapter title={t('facts.chapter.place')} /> : null}

          {/* The venue's own words, then the facts once, as chips that open what they mean. */}
          <AboutText text={place.description} alt={place.descriptionAlt} />
          <FactChips tags={tags} awareness={awareness} />

          <DetailChapter title={t('facts.chapter.way')} />

          {/* The facts with an action each. The distance is in the deciding line, not repeated here. */}
          <WhereSection place={place} onRoute={route.open} />

          {/* A big site's ways in, each with its own walk: the address above only finds the nearest one. */}
          {gates.length > 1 ? (
            <Section tiles title={t('place.entrances')}>
              {gates.map((gate, i) => (
                <EntranceRow key={i} place={place.name} name={entranceName(gate, i)} at={gate} />
              ))}
            </Section>
          ) : null}

          {/* Leaving now: the last connection home, as one row (docs/tech/TRANSIT.md). Event and plan pages carry the rest. */}
          <WayHome chapter from={place} after={now} title={place.name} target={`/p/${place._id}`} compact footerCredit={false} />

          {/* "Steht auf": the curated lists that hold it. */}
          <GuidesOn kind="place" id={place._id} />

          <LinkRail placeId={place._id} />

          <DetailFooter>
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('event.verified', { date: formatDate(place.verifiedAt) })}
            </ThemedText>
            {place.credit && !place.noImage ? <PhotoCredit credit={place.credit} /> : null}
            {home ? (
              <ThemedText variant="caption" tone="secondaryLabel">
                {t('home.credit')}
              </ThemedText>
            ) : null}
            {/* Way into the venue dashboard for the owner. Small print: most visitors are guests. */}
            {claim === 'pending' ? (
              <ThemedText variant="caption" tone="secondaryLabel">
                {t('manage.requests.claimPending')}
              </ThemedText>
            ) : claim === 'claimable' || claim === 'mine' ? (
              <Button
                variant="plain"
                tone="secondaryLabel"
                accessibilityRole="link"
                label={t(claim === 'mine' ? 'manage.requests.claimManage' : 'manage.requests.claimLink')}
                onPress={() => router.push((claim === 'mine' ? '/manage' : `/manage/claim/${place._id}`) as Href)}
                // Plain has no capsule, so no capsule padding: it lines up with the lines above.
                style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
              />
            ) : null}
          </DetailFooter>
        </DetailPage>
      </Swap>
      {/* Beside `Swap`, which takes one child (docs/tech/SEO.md). */}
      <JsonLd data={placeLd(place)} />
    </>
  );
}
