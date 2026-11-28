import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor, fitsAge } from '@convex/lib/age';
import { AwarenessList } from '@/components/awareness';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { DealBox } from '@/components/deal-box';
import { ListRow, Section } from '@/components/form';
import { DecisionLine, DetailEyebrow, DetailFooter, DetailPage, DetailSkeleton } from '@/components/detail';
import { IconButton } from '@/components/icon-button';
import { JsonLd } from '@/components/json-ld';
import { hoursLabel, HoursLookUpRow, HoursSection } from '@/components/hours';
import { reportItem } from '@/components/legal';
import { LinkRail } from '@/components/link-card';
import { DealSticker, Media, PhotoCredit, ProofSticker } from '@/components/media';
import { Appear, slide, Swap } from '@/components/motion';
import { PageTitle } from '@/components/page';
import { DetailState, Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { StubTile } from '@/components/stub-tile';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, detailArt, detailHero, space, unfitOpacity, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNearText } from '@/hooks/use-near';
import { useSeen } from '@/hooks/use-seen';
import { busyLabel } from '@/hooks/use-tonight';
import { t } from '@/i18n';
import { de, type Strings } from '@/i18n/de';
import { queryClock } from '@/utils/clock';
import { formatDate, formatDay, formatDayOfMonth, formatPrice, formatRun, formatShort, formatTime } from '@/utils/format';
import { CrewSignal, FollowButton, useSignals } from '@/screens/crew';
import { categoryWords, entranceName, ShareButton, useRoute } from '@/screens/event';
import { addToPlan } from '@/screens/feed/event-card';
import { openWhy } from '@/screens/feed/why-sheet';
import { WayHome } from '@/screens/home';
import { SaveButton, useSave } from '@/screens/list';
import { usePlanTray } from '@/utils/plan-tray';
import { placeLd } from '@/utils/structured-data';
import { learn } from '@/utils/tips';
import { openInMaps, showOnMap } from '@/utils/share';

/** One way into a big site: its name, how far it is (once a position is known), and the maps app at that point. */
function EntranceRow({ place, name, at }: { place: string; name: string; at: { lat: number; lng: number } }) {
  const near = useNearText(at);
  return <ListRow accessibilityRole="link" icon="directions" title={name} subtitle={near} accessory="external" onPress={() => openInMaps(`${place}, ${name}`, at)} />;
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
  const save = useSave({ kind: 'place', id: place?._id ?? id });
  const inPlan = usePlanTray().includes(place?._id ?? id);
  const brand = useBrand();
  useSeen(place?._id);
  // The skeleton fades into the page, never a blink (MOTION.md §3).
  if (!place) {
    return (
      <Swap id={place === undefined ? 'loading' : 'missing'} style={{ flex: 1 }}>
        {place === undefined ? (
          <DetailSkeleton />
        ) : (
          <DetailState loading={false} notFound={{ title: t('common.notFound'), back: t('common.back'), onBack: () => router.replace('/') }} />
        )}
      </Swap>
    );
  }

  // The sticker follows what the deal box shows this viewer (docs/tech/AGE.md).
  const deal = place.deal ? dealFor(place.deal, age)?.deal : undefined;
  const tier = deal ? [...deal.tiers].sort((x, y) => x.minGroupSize - y.minGroupSize)[0] : undefined;
  // Only tags we have copy for; unknown tags stay internal.
  const tags = place.tags.filter((tag): tag is keyof Strings['tag'] => tag in de.tag);
  // Unknown hours never lead the page: then what is on next decides (events come sorted by start).
  const next = place.events[0];
  // One that is simply on has no start to name: "Läuft bis So".
  const nextRun = next && formatRun(next);
  const lead = place.hours ? hoursLabel(place.hours) : nextRun ? `${t('plans.running')} ${nextRun}` : next ? t('place.next', { when: formatShort(next.startsAt) }) : null;
  const gates = place.entrances ?? [];
  // Social proof is a sticker on the picture; a page without one keeps it in the eyebrow.
  // One label: "Heute was los" (while it is true, docs/tech/HYPE.md "Live signals") before the lasting one.
  const proof = busyLabel(place) ?? (place.proof ? t(`proof.${place.proof}`) : null);

  // Same `Swap` as the skeleton's above, so the skeleton fades out as the page fades in.
  return (
    <>
      <Swap id="place" style={{ flex: 1 }}>
        <DetailPage
          title={place.name}
          hero={
            place.noImage ? undefined : place.image ? (
              <Media image={place.image} credit={place.credit} kind="place" seed={place._id} categories={place.categories} aspect={detailHero} />
            ) : (
              // No photo: a short band of the category's brand art, so the title is on the first screen.
              <Media image={null} kind="place" seed={place._id} categories={place.categories} aspect={detailArt} dot={false} popMark />
            )
          }
          // A stock photo stays still: the moving layer would crop its credit tag (same shortcut as `LeadCard`).
          still={!!place.image && !!place.credit}
          sticker={
            proof || tier ? (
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
            <>
              {/* The one filled button of the page: the way there. */}
              <Button icon="directions" label={t('action.route')} style={{ flex: 1 }} onPress={route.open} />
              {/* A place can be an option of a plan, like an event (docs/tech/SHARING.md "Places in a plan"). */}
              <IconButton
                icon={inPlan ? 'inPlan' : 'addToPlan'}
                label={inPlan ? t('plan.remove') : t('plan.add')}
                iconSize="body"
                color={inPlan ? brand.selected : undefined}
                accessibilityState={{ checked: inPlan }}
                onPress={() => addToPlan(place._id, 'place')}
              />
              <SaveButton kind="place" id={place._id} />
              <ShareButton compact path={`/p/${place._id}`} title={place.name} />
            </>
          }
          // The title block wears the category's soft colour; the picture fades into it.
          tint={categoryColor(place.categories).soft}
          menu={[
            { title: t('action.showOnMap'), icon: 'map', onPress: () => showOnMap(place) },
            { title: t('less.mine'), icon: 'minus', onPress: () => openWhy({ item: { categories: place.categories, place } }) },
            reportItem('place', place._id),
          ]}
          head={
            <PageTitle
              title={place.name}
              eyebrow={<DetailEyebrow badge={place.noImage ? proof : null} words={[...categoryWords(place.categories), t(`setting.${place.setting}`)]} />}>
              {/* The line that decides: open now (or what is on next), where (a town around the city), how far, how dear. */}
              <DecisionLine parts={[lead, place.town, near, '€'.repeat(place.priceLevel)]} />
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
          {place.deal ? <DealBox deal={place.deal} /> : null}

          {/* What is on here comes first: it is why most people open a place. Follow sits under it, because that is what
              it follows: one push per new event and deal here (docs/tech/SOCIAL.md). The block glides when one above it
              comes, goes or grows. */}
          <Animated.View layout={slide} style={{ gap: space.sm }}>
            <SectionHeader level="editorial" title={t('place.upcoming')} />
            {place.events.length === 0 ? (
              <Message icon="desert-cacti" title={t('place.noEvents')} body={t('place.noEventsFollow')} />
            ) : (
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
                          leading={<StubTile caption={formatDay(e.startsAt).replace(/\.$/, '')} big={formatDayOfMonth(e.startsAt)} color={categoryColor(e.categories).soft} />}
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
            )}
            <FollowButton placeId={place._id} style={{ alignSelf: 'flex-start' }} />
          </Animated.View>

          {/* The facts, each a row with its own action. The distance is in the deciding line, not repeated here. */}
          <Section>
            <ListRow accessibilityRole="link" icon="place" title={place.address} accessory="external" onPress={route.open} />
            {place.hours ? null : <HoursLookUpRow place={place} />}
            {/* Kneipentour stays subtle (PRODUCT §7): a plain row on bar pages, no own entry anywhere else. */}
            {place.categories.includes('bar') ? (
              <ListRow accessibilityRole="link" icon="drop" title={t('surprise.makeTour')} onPress={() => router.push(`/surprise?tour=1&start=${place._id}` as Href)} />
            ) : null}
          </Section>

          {/* A big site's ways in, each with its own walk: the address above only finds the nearest one. */}
          {gates.length > 1 ? (
            <Section title={t('place.entrances')}>
              {gates.map((gate, i) => (
                <EntranceRow key={i} place={place.name} name={entranceName(gate, i)} at={gate} />
              ))}
            </Section>
          ) : null}

          <HoursSection place={place} />

          {tags.length > 0 ? (
            <Section title={t('place.features')}>
              {tags.map((tag) => (
                <ListRow key={tag} icon="check" title={t(`tag.${tag}`)} />
              ))}
            </Section>
          ) : null}

          <LinkRail placeId={place._id} />

          <AwarenessList signals={place.awareness} />

          {/* Leaving now: the last connection home, as one row (docs/tech/TRANSIT.md). Event and plan pages carry the rest. */}
          <WayHome from={place} after={now} title={place.name} target={`/p/${place._id}`} compact footerCredit={false} />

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
                <ThemedText variant="caption" tone="secondaryLabel">
                  {t('home.credit')}
                </ThemedText>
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
