import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { fitsAge } from '@convex/lib/age';
import { AboutText } from '@/components/about-text';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { DealBox, useDealClaim } from '@/components/deal-box';
import { ListRow, Section } from '@/components/form';
import { AwarenessCard, FactChips, FactTiles, tagKeys } from '@/components/facts';
import { DecisionLine, DetailChapter, DetailEyebrow, DetailFooter, DetailMissing, DetailPage, DetailSkeleton, detailStickers, heroOf } from '@/components/detail';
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
import { categoryColor, space, unfitOpacity, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useHomeStop } from '@/hooks/use-home';
import { useNearText } from '@/hooks/use-near';
import { useSeen } from '@/hooks/use-seen';
import { useShareLink } from '@/hooks/use-share-link';
import { busyLabel } from '@/hooks/use-tonight';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { formatDate, formatDay, formatDayOfMonth, formatPrice, formatPriceLevel, formatRun, formatShort, formatTime } from '@/utils/format';
import { CrewSignal, FollowButton, useSignals } from '@/screens/crew';
import { openWhy } from '@/screens/feed/why-sheet';
import { WayHome } from '@/screens/home';
import { SaveButton, useSave } from '@/screens/list';
import { useAddToPlan } from '@/utils/add-to-plan';
import { categoryWords } from '@/utils/categories';
import { entranceName, useRoute } from '@/utils/place-route';
import { useInPlan } from '@/utils/plan-tray';
import { placeLd } from '@/utils/structured-data';
import { learn } from '@/utils/tips';
import { openInMaps, showOnMap } from '@/utils/share';

/** One way into a big site: its name, how far it is (once a position is known), and the maps app at that point. */
function EntranceRow({ place, name, at }: { place: string; name: string; at: { lat: number; lng: number } }) {
  const near = useNearText(at);
  return <ListRow accessibilityRole="link" icon="directions" title={name} subtitle={near} accessory="external" onPress={() => openInMaps(`${place}, ${name}`, at)} />;
}

/**
 * "Wann und wo": the address with the route, the hours as one row that unfolds the week (`useHoursRows`). A component of
 * its own because the hours' rows come from a hook, and the page has no place before it loads.
 */
function WhereSection({ place, onRoute }: { place: Parameters<typeof useHoursRows>[0] & { address: string }; onRoute: () => void }) {
  const hours = useHoursRows(place);
  return (
    <Section>
      <ListRow accessibilityRole="link" icon="place" title={place.address} accessory="external" onPress={onRoute} />
      {hours}
    </Section>
  );
}

export function PlaceDetail({ id }: { id: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => queryClock());
  const place = useQuery(api.places.get, { id, now });
  const claim = useQuery(api.requests.claimState, { placeId: id });
  // Asked with the page, not a round trip after it: `LinkRail` and `FollowButton` share these subscriptions and have
  // their answer on their first render.
  useQuery(api.links.forItem, { placeId: id });
  useQuery(api.follows.state, { placeId: id });
  const { age } = useAge();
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
  // The skeleton fades into the page, never a blink (MOTION.md §3).
  if (!place) {
    return (
      <Swap id={place === undefined ? 'loading' : 'missing'} style={{ flex: 1 }}>
        {place === undefined ? (
          <DetailSkeleton />
        ) : (
          <DetailMissing />
        )}
      </Swap>
    );
  }

  // Only tags we have words for, in the order the glance strip picks them; unknown tags stay internal.
  const tags = tagKeys(place.tags);
  const awareness = place.awareness ?? [];
  const tint = categoryColor(place.categories).soft;
  // Unknown hours never lead the page: then what is on next decides (events come sorted by start).
  const next = place.events[0];
  // One that is simply on has no start to name: "Läuft bis So".
  const nextRun = next && formatRun(next);
  const lead = place.hours ? hoursLabel(place.hours) : nextRun ? `${t('plans.running')} ${nextRun}` : next ? t('place.next', { when: formatShort(next.startsAt) }) : null;
  const gates = place.entrances ?? [];
  // Social proof is a sticker on the picture; a page without one keeps it in the eyebrow.
  // One label: "Heute was los" (while it is true, docs/tech/HYPE.md "Live signals") before the lasting one.
  const proof = busyLabel(place) ?? (place.proof ? t(`proof.${place.proof}`) : null);

  const follow = <FollowButton placeId={place._id} gateName={place.name} style={{ alignSelf: 'flex-start' }} />;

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
              {/* The one filled button of the page: the deal while it can be claimed (owner, 2026-12-01), else the way
                  there (the address row keeps the route). */}
              {dealClaim?.action ? (
                <Button icon="deal" label={dealClaim.action.label} style={{ flex: 1 }} onPress={dealClaim.action.onPress} busy={!dealClaim.action.onPress} />
              ) : (
                <Button icon="directions" label={t('action.route')} style={{ flex: 1 }} onPress={route.open} />
              )}
              {/* A place can be an option of a plan, like an event (docs/tech/SHARING.md "Places in a plan"). */}
              <IconButton
                icon={inPlan ? 'inPlan' : 'addToPlan'}
                // As the event page's button says it: the state, with `checked`.
                label={inPlan ? t('plan.inPlan') : t('plan.add')}
                iconSize="body"
                color={inPlan ? brand.selected : undefined}
                accessibilityState={{ checked: inPlan }}
                onPress={() => addToPlan(place._id, 'place')}
              />
              <SaveButton kind="place" id={place._id} name={place.name} />
            </>
          }
          // The title block wears the category's soft colour; the picture fades into it.
          tint={tint}
          menu={[
            // In the menu, not the bar: the bar holds one filled button and two icons (Zum Plan, merken).
            { title: t('action.share'), icon: 'share', onPress: () => void shareLink(`/p/${place._id}`, place.name) },
            { title: t('action.showOnMap'), icon: 'map', onPress: () => showOnMap(place) },
            { title: t('less.mine'), icon: 'minus', onPress: () => openWhy({ item: { categories: place.categories, place } }) },
            reportItem('place', place._id, place.name),
          ]}
          head={
            <PageTitle
              title={place.name}
              eyebrow={<DetailEyebrow badge={place.noImage ? proof : null} words={[...categoryWords(place.categories), t(`setting.${place.setting}`)]} />}>
              {/* The line that decides: open now (or what is on next), where (a town around the city), how far, how dear. */}
              <DecisionLine parts={[lead, place.town, near, formatPriceLevel(place.priceLevel)]} />
              {/* "Is this for me?" before the first scroll: the strongest facts, each opens what it means. */}
              <FactChips tags={tags} awareness={awareness} />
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
          {/* The page in four chapters, each named by the question it answers (owner, 2026-12-01). */}
          {dealClaim || place.description || place.events.length ? <DetailChapter title={t('facts.chapter.about')} /> : null}

          {dealClaim ? <DealBox claim={dealClaim} /> : null}

          {/* The venue's own words: what kind of place this is. */}
          <AboutText text={place.description} alt={place.descriptionAlt} />

          {/* What is on here: it is why most people open a place. Follow sits under it, because that is what
              it follows: one push per new event and deal here (docs/tech/SOCIAL.md). The block glides when one above it
              comes, goes or grows. Nothing on: one quiet line with Follow under "Mehr" (below), not a header over a void. */}
          {place.events.length ? (
            <Animated.View layout={slide} style={{ gap: space.sm }}>
              <SectionHeader level="editorial" title={t('place.upcoming')} />
              <Section>
                {place.events.map((e, i) => {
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
                          onPress={() => router.push({ pathname: '/e/[id]', params: { id: e._id } })}
                        />
                      </View>
                    </StaggerIn>
                  );
                })}
              </Section>
              {follow}
            </Animated.View>
          ) : null}

          {tags.length || awareness.length ? <DetailChapter title={t('facts.chapter.fit')} /> : null}

          {/* The facts as tiles and awareness as one block; what each means is in the sheet a tap opens. */}
          <FactTiles tags={tags} tint={tint} />
          <AwarenessCard signals={awareness} />

          <DetailChapter title={t('facts.chapter.where')} />

          {/* The facts with an action each. The distance is in the deciding line, not repeated here. */}
          <WhereSection place={place} onRoute={route.open} />

          {/* A big site's ways in, each with its own walk: the address above only finds the nearest one. */}
          {gates.length > 1 ? (
            <Section title={t('place.entrances')}>
              {gates.map((gate, i) => (
                <EntranceRow key={i} place={place.name} name={entranceName(gate, i)} at={gate} />
              ))}
            </Section>
          ) : null}

          {/* Leaving now: the last connection home, as one row (docs/tech/TRANSIT.md). Event and plan pages carry the rest. */}
          <WayHome from={place} after={now} title={place.name} target={`/p/${place._id}`} compact footerCredit={false} />

          <DetailChapter title={t('facts.chapter.more')} />

          {place.events.length ? null : (
            <Animated.View layout={slide} style={{ gap: space.sm }}>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t('place.noEventsQuiet')}
              </ThemedText>
              {follow}
            </Animated.View>
          )}

          {place.website || place.categories.includes('bar') ? (
            <Section>
              {place.website ? (
                <ListRow accessibilityRole="link" icon="link" title={new URL(place.website).host.replace(/^www./, '')} accessory="external" onPress={() => openLink({ url: place.website!, platform: 'web' })} />
              ) : null}
              {/* Kneipentour stays subtle (PRODUCT §7): a plain row on bar pages, no own entry anywhere else. */}
              {place.categories.includes('bar') ? (
                <ListRow icon="drop" title={t('surprise.makeTour')} href={`/surprise?tour=1&start=${place._id}` as Href} />
              ) : null}
            </Section>
          ) : null}

          <LinkRail placeId={place._id} />

          <DetailFooter
            rows={[
              // Way into the venue dashboard for the owner. Kept quiet: most visitors are guests.
              claim === 'pending' ? (
                <ListRow key="claim" icon="store" title={t('manage.requests.claimPending')} />
              ) : claim === 'claimable' || claim === 'mine' ? (
                <ListRow
                  key="claim"
                  accessibilityRole="link"
                  icon="store"
                  title={t(claim === 'mine' ? 'manage.requests.claimManage' : 'manage.requests.claimLink')}
                  onPress={() => router.push((claim === 'mine' ? '/manage' : `/manage/claim/${place._id}`) as Href)}
                />
              ) : null,
            ]}
            notes={
              <>
                <ThemedText variant="caption" tone="secondaryLabel">
                  {t('event.verified', { date: formatDate(place.verifiedAt) })}
                </ThemedText>
                {place.credit && !place.noImage ? <PhotoCredit credit={place.credit} /> : null}
                {home ? (
                  <ThemedText variant="caption" tone="secondaryLabel">
                    {t('home.credit')}
                  </ThemedText>
                ) : null}
              </>
            }
          />
        </DetailPage>
      </Swap>
      {/* Beside `Swap`, which takes one child (docs/tech/SEO.md). */}
      <JsonLd data={placeLd(place)} />
    </>
  );
}
