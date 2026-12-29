import type { FunctionReturnType } from 'convex/server';
import { Link, type Href } from 'expo-router';
// design-ok: SymbolView for a symbol effect, which Icon does not have; names still come from `icons`
import { SymbolView } from 'expo-symbols';
import { memo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor, fitsAge } from '@convex/lib/age';
import type { Reason } from '@convex/lib/rank';
import { endingSoon } from '@convex/lib/span';
import { Badge } from '@/components/badge';
import { cardSurface } from '@/components/card';
import { CardFrame, DealHem, DealLine, EventMeta, GiveawayHem, GiveawayLine, stubLine, stubOf, useLargeText, type GiveawayWords, type Teaser } from '@/components/card-frame';
import { linkMenu, useCardMenu, type CardAction } from '@/components/card-menu';
import { crewLine, CrewSignal } from '@/components/crew-signal';
import { hoursLabel } from '@/components/hours';
import { Icon } from '@/components/icon';
import { Media } from '@/components/media';
import { Swap } from '@/components/motion';
import { RailCard } from '@/components/rail-card';
import { Skeleton } from '@/components/skeleton';
import { SwipeAction } from '@/components/swipe-action';
import { TipSpot } from '@/components/tip';
import { useOpenGiveaway } from '@/hooks/use-giveaway';
import { useHereAction } from '@/screens/here/action';
import { useNearText } from '@/hooks/use-near';
import { useNow } from '@/hooks/use-now';
import { useShareLink } from '@/hooks/use-share-link';
import { busyLabel, phaseLabel, useDealState, useLiveLabel } from '@/hooks/use-tonight';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, detailArt, icons, iconSize, leadCard, parallax, planCard, pop, radius, railCard, space, spring, stubMaxScale, timelineRow, type, unfitOpacity, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { addToPlan, tapOf } from '@/utils/add-to-plan';
import { categoryWords } from '@/utils/categories';
import { eventHref, openPlaceInMaps, placeHref } from '@/utils/entry';
import { ageNote } from '@/utils/deal-note';
import { alsoLine, formatDayDate, formatDayMonth, formatPrice, formatPriceLevel, formatTime } from '@/utils/format';
import { thumbImage } from '@/utils/photo-fit';
import { useInPlan, type PlanFace } from '@/utils/plan-tray';
import { count, learn, useTip } from '@/utils/tips';
import { perkText } from '@convex/lib/perk';

export type FeedItem = FunctionReturnType<typeof api.feed.list>[number];
export type FeedPlace = FunctionReturnType<typeof api.feed.placePage>['rows'][number];
export type { Teaser };

/** A long run (an exhibition) on one of its many days, not its opening: a row of the day (`feed.list` with `long`). */
export const everyDay = (x: FeedItem) => x.longUntil != null && (x.endsAt != null || x.runsUntil != null);
/**
 * What may be a card of a rail, a pick or the lead: every event, but a long run only in its last 14 days
 * (`endingSoon`), where its card says "Nur noch bis 20.12." (`PickCard`). Otherwise it would fill the rails for months.
 */
export const inRail = (x: FeedItem, now: number) => !everyDay(x) || endingSoon(x.longUntil, now);

/**
 * The teaser this viewer gets (docs/tech/AGE.md): the deal, its alcohol-free variant when too young, or none.
 * The perk is worded as everywhere (`perkText`). Unknown age: the deal with who it is for (`ageNote`). A brand's round
 * wears the brand's look only for who may have it; its alcohol-free side is plum and says who pays.
 */
export const teaserFor = (deal: FeedItem['deal'], age: number | undefined): Teaser => {
  const mine = deal && dealFor(deal, age);
  const tier = mine?.deal.firstTier;
  if (!mine || !tier) return null;
  const full = mine.kind === 'full';
  const extra = deal.brand ? { pill: t('campaign.guest.ad'), note: t('campaign.guest.by', { brand: deal.brand.name }) } : full ? ageNote(deal.ageMin, deal.alcoholFree?.firstTier?.perk, age) : {};
  return { firstTier: { ...tier, perk: perkText(tier.perk), ...extra }, brand: full ? deal.brand : null };
};

/** "Regen erwartet" / "Perfektes Wetter" on outdoor cards (docs/tech/WEATHER.md). */
const weatherLabel = (w: FeedItem['weather']) => (w === 'rain' ? t('feed.weatherRain') : w === 'sun' ? t('feed.weatherSun') : w === 'cold' ? t('feed.weatherCold') : null);

/** A pick's reason line: words, or "Dein Ding" with the category as a tag. */
type ReasonLabel = string | { text: string; tag: string };

/** Why something is recommended, in words (docs/tech/RANKING.md). The crew has its own line (CrewSignal). */
const reasonText = (reason: Reason | undefined): ReasonLabel | undefined =>
  !reason
    ? undefined
    : reason.kind === 'tier' || reason.kind === 'follow' || reason.kind === 'explore' || reason.kind === 'also' || reason.kind === 'trait' || reason.kind === 'novel'
      ? t(`feed.reason.${reason.kind}`)
      : reason.kind === 'hype'
        ? t(`proof.${reason.level}`)
        : reason.kind === 'like'
          ? t('feed.reason.like', { name: reason.name })
          : { text: t('feed.reason.interest'), tag: categoryWords([reason.category])[0] };

/**
 * The reason line of a pick. Live: the hype level can move up while the card is on screen, so it cross-fades.
 * `onWhy` (web): the line is the button to "Warum sehe ich das?", marked by the info glyph. The web has no long-press
 * menu, so the entry is on the card, like its +.
 */
function ReasonLine({ reason, lines, onWhy }: { reason: ReasonLabel; lines?: number; onWhy?: () => void }) {
  const text = typeof reason === 'string' ? reason : reason.text;
  const line = (
    <Swap id={typeof reason === 'string' ? reason : `${reason.text}·${reason.tag}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' }}>
      <ThemedText variant="captionStrong" tone="secondaryLabel" numberOfLines={lines}>
        {text}
      </ThemedText>
      {typeof reason === 'string' ? null : <Badge label={reason.tag} />}
      {onWhy ? <Icon name="info" size="inline" color={colors.secondaryLabel} /> : null}
    </Swap>
  );
  if (!onWhy) return line;
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={text === t('less.title') ? text : `${text}. ${t('less.title')}`}
      // Web only, where `hitSlop` does nothing: the padding is the touch target, taken back from the lines around it.
      style={{ alignSelf: 'flex-start', paddingVertical: space.md, marginVertical: -space.md, paddingRight: space.md }}
      onPress={(e) => {
        // The card around it is a link (an <a> on web): the line must not also open the event.
        e?.preventDefault?.();
        e?.stopPropagation?.();
        onWhy();
      }}>
      {line}
    </Touchable>
  );
}

/** The card's social-proof label (docs/tech/HYPE.md). It takes the reason's line when there is no reason: one line, one label. */
const proofText = (proof: FeedItem['proof']) => (proof ? t(`proof.${proof}`) : undefined);

/**
 * Whether a rail card has a label line, as far as its rail can tell (a round looking for people shows only on the
 * card): when one card of a rail has it, every card keeps the line free, so the titles stand at one height.
 */
export const labelled = (item: FeedItem | FeedPlace, now: number, why?: Reason) => !!(busyLabel(item, now) ?? reasonText(why) ?? proofText(item.proof));

const ios = process.env.EXPO_OS === 'ios';
const web = process.env.EXPO_OS === 'web';
/** Events opened by tap before the long-press peek is taught. */
const PEEK_AFTER = 3;

/**
 * "Bar · Club · Offen bis 2 · €€€": the kind first on every row, so the column scans. Unknown hours are left out (a card
 * never says "we don't know"; the place page has the look-up row), and so is the usual price. On a holiday nobody
 * entered hours for, the line says no hours either: the row's facts carry "Zeiten können abweichen" (`mayDiffer`).
 */
// `day`: the card stands on another day's list, so the hours are that day's ("Sa. 18–1"), or left out when not known.
const placeMeta = (item: FeedPlace, now: number, tz?: string, day?: number) => {
  const hours = hoursLabel(item.hours, now, tz, day);
  return [...categoryWords(item.categories), hours !== t('hours.unknown') && hours !== t('hours.mayDiffer') && hours, formatPriceLevel(item.priceLevel)]
    .filter(Boolean)
    .join(' · ');
};
const mayDiffer = (item: FeedPlace, now: number, tz?: string, day?: number) => (hoursLabel(item.hours, now, tz, day) === t('hours.mayDiffer') ? t('hours.mayDiffer') : null);

/** What a screen reader hears for an event outside the viewer's age: the grey alone says nothing. */
const unfitLabel = (item: FeedItem, now: number, signal?: string[]) => [item.title, stubOf(item, now).day, stubOf(item, now).time, item.place?.name, crewLine(signal), t('feed.ageNoFit')].filter(Boolean).join(', ');
/** The same for a place with an age lock of its own. */
const unfitPlaceLabel = (item: FeedPlace, signal?: string[]) => [item.name, crewLine(signal), t('feed.ageNoFit')].filter(Boolean).join(', ');
/** An age lock in words: "ab 18", "bis 17". */
const ageWords = (item: { ageMin?: number | null; ageMax?: number | null }) => [item.ageMin != null ? t('feed.age', { age: item.ageMin }) : null, item.ageMax != null ? t('feed.ageMax', { age: item.ageMax }) : null];

type Share = ReturnType<typeof useShareLink>;
/** Opens the place in the maps app; the pin keeps it exact. */
const mapsTo = (place: { name: string; town: string | null; lat: number; lng: number }) => void openPlaceInMaps(place.name, place.town, place);
/** The long-press actions of an event: iOS's menu beside the peek (`linkMenu`), Android's on a long-press (`useCardMenu`). The web has neither: its cards carry the + and, on a pick, the reason line as the way to "Warum sehe ich das?". */
const eventActions = (item: FeedItem, inPlan: boolean, share: Share, /** A pick: "Warum sehe ich das?" with "Weniger davon". */ onWhy?: () => void, /** "Verwalten" for admins and its team (`useHere`). */ here: CardAction[] = []): CardAction[] => [
  ...(onWhy ? [{ title: t('less.title'), icon: 'questionmark.circle', onPress: onWhy } as const] : []),
  { title: inPlan ? t('plan.remove') : t('plan.add'), icon: inPlan ? 'minus.circle' : 'plus.circle', onPress: () => addToPlan(item._id, undefined, faceOf(item)) },
  { title: t('action.share'), icon: 'square.and.arrow.up', onPress: () => void share(`/e/${item._id}`, item.title) },
  ...(item.place ? [{ title: t('action.maps'), icon: 'map', onPress: () => mapsTo(item.place!) } as const] : []),
  ...here,
];
const placeActions = (item: FeedPlace, inPlan: boolean, share: Share, /** A pick, as on `eventActions`. */ onWhy?: () => void, here: CardAction[] = []): CardAction[] => [
  ...(onWhy ? [{ title: t('less.title'), icon: 'questionmark.circle', onPress: onWhy } as const] : []),
  { title: inPlan ? t('plan.remove') : t('plan.add'), icon: inPlan ? 'minus.circle' : 'plus.circle', onPress: () => addToPlan(item._id, 'place', faceOf(item)) },
  { title: t('action.share'), icon: 'square.and.arrow.up', onPress: () => void share(`/p/${item._id}`, item.name) },
  { title: t('action.maps'), icon: 'map', onPress: () => mapsTo(item) },
  ...here,
];

/** "Verwalten" on a card's long-press, for admins and the thing's own team (src/screens/here); none for guests. */
function useHere(item: FeedItem | FeedPlace) {
  const event = 'startsAt' in item ? item : null;
  return useHereAction(
    event
      ? { kind: 'event', id: event._id, title: event.title, series: event.series, deal: event.deal && { id: event.deal._id, title: event.deal.title } }
      : { kind: 'place', id: item._id, title: (item as FeedPlace).name, deal: item.deal && { id: item.deal._id, title: item.deal.title } },
    event ? { organizerId: event.organizerId } : { placeId: item._id },
  );
}

/** How a feed item looks in the plan tray: its picture as the row shows it, its name, when and where. */
export const faceOf = (item: FeedItem | FeedPlace): PlanFace =>
  'title' in item
    ? { title: item.title, image: thumbImage(item), categories: item.categories, crop: item.crop, deal: item.deal, startsAt: item.startsAt, placeName: item.place?.name }
    : { title: item.name, image: thumbImage(item), categories: item.categories, crop: item.crop, deal: item.deal };

/**
 * The + of an event: puts it into the plan tray or takes it out. The icon swap is the state; on a press it also
 * moves once (MOTION.md "Symbol effects"): iOS bounces the SF Symbol, Android and web scale it from `pop.from` to 1
 * with `spring.expressiveFast`. Purpose: feedback. Reduce Motion: only the swap. The haptic is `addToPlan`'s.
 */
function PlanToggle({ item }: { item: FeedItem | FeedPlace }) {
  const id = item._id;
  // A place goes into a plan too (docs/tech/SHARING.md "Places in a plan").
  const kind = 'title' in item ? undefined : 'place';
  const brand = useBrand();
  const inPlan = useInPlan(id);
  const reduce = useReducedMotion();
  // Only after a press: a + that scrolls into view must not bounce.
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  // Android and web draw the glyph as text, which grows with the text size: the box grows with it, so it isn't cut.
  const { fontScale } = useWindowDimensions();
  const glyph = iconSize.hero * (ios ? 1 : fontScale);
  return (
    <Touchable
      accessibilityRole="button"
      // A button, not a checkbox, to a screen reader: the label says what a press does.
      accessibilityLabel={inPlan ? t('plan.remove') : t('plan.add')}
      accessibilityState={{ checked: inPlan }}
      onPress={(e) => {
        // The card around it is a link (an <a> on web): the + must not also open the event.
        e?.preventDefault?.();
        e?.stopPropagation?.();
        // Its picture flies from the tap into the tray (plan-bar.tsx).
        const result = addToPlan(id, kind, faceOf(item), tapOf(e));
        // Full: `addToPlan` said why in its toast.
        if (result === 'full') return;
        if (ios) setPressed(true);
        else scale.set(withSequence(withTiming(pop.from, { duration: 0 }), withSpring(1, spring.expressiveFast)));
      }}
      style={{ minWidth: control.md, minHeight: control.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full }}>
      <Animated.View style={popped}>
        {/* The outline and the filled glyph cross-fade (expo-symbols has no replace effect); the first frame is still. */}
        <Swap id={inPlan ? 1 : 0}>
          {/* SymbolView directly, from the same `icons` map: `Icon` has no symbol effect. */}
          <SymbolView
            name={icons[inPlan ? 'inPlan' : 'addToPlan']}
            size={glyph}
            // Full ink at rest: the welcome card teaches "+", so it is not the quietest thing on the row. Never blue (not the page's action).
            tintColor={(inPlan ? brand.selected : colors.label) as string}
            animationSpec={pressed && !reduce ? { effect: { type: 'bounce' } } : undefined}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Swap>
      </Animated.View>
    </Touchable>
  );
}

/**
 * Event card. The + puts it in the plan tray. iOS: long-press peeks the detail with quick actions.
 * `age` is the viewer's: an event outside it is greyed (the age badge says why) and still opens.
 */
export const EventCard = memo(function EventCard({
  item,
  age,
  signal,
  reason,
  giveaway,
  href,
}: {
  item: FeedItem;
  age: number | undefined;
  signal?: string[];
  reason?: string;
  /** The hem's words where the viewer is in the event's giveaway; default what is to win while it is open. */
  giveaway?: GiveawayWords;
  /** Where the card leads instead of the event's page (an entry of a giveaway on Pläne). */
  href?: Href;
}) {
  const open = useOpenGiveaway(item);
  const inPlan = useInPlan(item._id);
  const share = useShareLink();
  const price = formatPrice(item);
  const fits = fitsAge(item, age);
  const near = useNearText(item.place);
  // One label per card (docs/tech/HYPE.md "Live signals"): what is live tonight → why it ranks → its social proof.
  const clock = useNow();
  const live = useLiveLabel(item, clock);
  const dealState = useDealState(item.deal, item.place?._id, item.startsAt);
  const stub = stubOf(item, clock);
  const actions = eventActions(item, inPlan, share, undefined, useHere(item));
  const { onLongPress, menu } = useCardMenu(actions);

  return (
    <>
      <Link href={href ?? eventHref(item._id)} asChild>
        <Link.Trigger>
          <Touchable style={cardSurface} onLongPress={onLongPress} accessibilityLabel={fits ? undefined : unfitLabel(item, clock, signal)}>
            <CardFrame
              zoom
              dimmed={!fits}
              kind="event"
              id={item._id}
              title={item.title}
              image={item.image}
              credit={item.credit}
              crop={item.crop}
              noImage={item.noImage}
              categories={item.categories}
              deal={teaserFor(item.deal, age)}
              dealState={dealState}
              giveaway={giveaway ?? open}
              signal={signal}
              reason={live ?? reason ?? proofText(item.proof)}
              meta={<EventMeta time={stub.time} where={[stub.day, item.place?.name, item.place?.town, near].filter(Boolean).join(' · ')} />}
              facts={
                price != null || item.ageMin != null || item.ageMax != null || item.isSample || item.weather || item.solo || item.awareness || item.also ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                    {/* One event on several dates is one card; its later ones in a quiet line (mock-up termine.html). */}
                    {item.also ? (
                      <ThemedText variant="caption" tone="secondaryLabel" style={{ flexBasis: '100%' }}>
                        {alsoLine(item.also, item.startsAt)}
                      </ThemedText>
                    ) : null}
                    {price != null ? <Badge label={price} /> : null}
                    {item.ageMin != null ? <Badge label={t('feed.age', { age: item.ageMin })} /> : null}
                    {item.ageMax != null ? <Badge label={t('feed.ageMax', { age: item.ageMax })} /> : null}
                    <SharedBadges item={item} />
                    {item.isSample ? <Badge label={t('feed.sample')} muted /> : null}
                  </View>
                ) : null
              }
              trailing={<PlanToggle item={item} />}
            />
          </Touchable>
        </Link.Trigger>
        <Link.Preview />
        {linkMenu(actions)}
      </Link>
      {menu}
    </>
  );
});

/** The facts an event and a place card both show: good alone, awareness, the weather. */
function SharedBadges({ item }: { item: Pick<FeedPlace, 'solo' | 'awareness' | 'weather'> }) {
  return (
    <>
      {item.solo ? <Badge label={t('feed.solo')} /> : null}
      {item.awareness ? <Badge label={t('awareness.badge')} /> : null}
      {item.weather ? <Badge label={weatherLabel(item.weather)!} /> : null}
    </>
  );
}

/** Place card: same frame, no time. The + puts it in the plan tray like an event (the plan then asks "Wann?"). Outside the viewer's age it is greyed like an event, its badge saying why. */
export const PlaceCard = memo(function PlaceCard({ item, age, signal, reason }: { item: FeedPlace; age: number | undefined; signal?: string[]; reason?: string }) {
  const inPlan = useInPlan(item._id);
  const share = useShareLink();
  const near = useNearText(item);
  const clock = useNow();
  const live = useLiveLabel(item, clock);
  const dealState = useDealState(item.deal, item._id);
  const fits = fitsAge(item, age);
  const actions = placeActions(item, inPlan, share, undefined, useHere(item));
  const { onLongPress, menu } = useCardMenu(actions);
  return (
    <>
      <Link href={placeHref(item._id)} asChild>
        <Link.Trigger>
          <Touchable style={cardSurface} onLongPress={onLongPress} accessibilityLabel={fits ? undefined : unfitPlaceLabel(item, signal)}>
            <CardFrame
              zoom
              dimmed={!fits}
              kind="place"
              id={item._id}
              title={item.name}
              image={item.image}
              credit={item.credit}
              crop={item.crop}
              noImage={item.noImage}
              categories={item.categories}
              deal={teaserFor(item.deal, age)}
              dealState={dealState}
              signal={signal}
              reason={live ?? reason ?? proofText(item.proof)}
              meta={
                <ThemedText variant="subhead" tone="secondaryLabel">
                  {[placeMeta(item, clock), item.town, near].filter(Boolean).join(' · ')}
                </ThemedText>
              }
              facts={
                item.ageMin != null || item.ageMax != null || item.weather || item.solo || item.awareness ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                    {ageWords(item).map((age) => (age ? <Badge key={age} label={age} /> : null))}
                    <SharedBadges item={item} />
                  </View>
                ) : null
              }
              trailing={<PlanToggle item={item} />}
            />
          </Touchable>
        </Link.Trigger>
        <Link.Preview />
        {linkMenu(actions)}
      </Link>
      {menu}
    </>
  );
});

/**
 * The poster card, one of the feed's two shapes (the other is `FeedRow`): picture, why, title, when and where.
 * Sits in a `Rail` (a `RailCard`, as tall as its neighbours when wrapped in a `StaggerIn`). An event or a place.
 * iOS: the picture zooms into the detail page; long-press peeks it. Outside the viewer's age it is greyed.
 * `reason` is the ranking's own object, stable per ranking, so the memoised card skips the feed's re-renders.
 */
export const PickCard = memo(function PickCard({
  item,
  age,
  reason: why,
  signal,
  tz,
  day,
  reserve,
  dated,
  onOpen,
  onWhy,
}: {
  item: FeedItem | FeedPlace;
  age: number | undefined;
  reason?: Reason;
  signal?: string[];
  /** The region's time zone, for a place's hours. */
  tz?: string;
  /** A place on Entdecken: where the picked day begins, as on `FeedRow`. Its hours line then speaks about that day. */
  day?: number;
  /** Another card of the rail has a label line (`labelled`): this one keeps it free. */
  reserve?: boolean;
  /** The "Bald" rail, beyond the day strip: the date instead of the weekday ("Sa., 19.12. · 20:00 · Stadthalle"). */
  dated?: boolean;
  /** Called with the pick's reason when the card is opened (the pick counts, docs/tech/CONVERSION.md). */
  onOpen?: (reason: Reason | undefined) => void;
  /** A pick of the "Für dich" rail: the long-press menu (iOS, Android) opens "Warum sehe ich das?" (`why-sheet.tsx`); on the web the reason line does. */
  onWhy?: (item: FeedItem | FeedPlace, reason: Reason | undefined) => void;
}) {
  const event = 'startsAt' in item ? item : null;
  const askWhy = onWhy ? () => onWhy(item, why) : undefined;
  const inPlan = useInPlan(item._id);
  const share = useShareLink();
  const fits = fitsAge(item, age);
  const near = useNearText(event ? event.place : (item as FeedPlace));
  const clock = useNow();
  const live = useLiveLabel(item, clock);
  const reason = live ?? reasonText(why) ?? proofText(item.proof);
  // "Tipp der Redaktion" is followed by the tip itself (docs/tech/GUIDES.md), unless a live label took the reason's line.
  const teaser = teaserFor(item.deal, age);
  const giveaway = useOpenGiveaway(event);
  const quote = !live && why?.kind === 'tier' && item.tip ? t('guides.quote', { tip: item.tip }) : undefined;
  const here = useHere(item);
  return (
    <RailCard
      grow
      href={event ? eventHref(event._id) : placeHref(item._id)}
      kind={event ? 'event' : 'place'}
      id={item._id}
      title={event ? event.title : (item as FeedPlace).name}
      image={item.image}
      credit={item.credit}
      crop={item.crop}
      noImage={item.noImage}
      categories={item.categories}
      line={
        event
          ? [everyDay(event) ? t('feed.lastDays', { date: formatDayMonth(event.longUntil!) }) : dated ? `${formatDayDate(event.startsAt)} · ${formatTime(event.startsAt)}` : stubLine(event, clock), event.place?.name, event.place?.town]
              .filter(Boolean)
              .join(' · ')
          : quote
            ? // A place's tip stands in for its facts line: the card stays as tall as its neighbours.
              ''
            : [placeMeta(item as FeedPlace, clock, tz, day), (item as FeedPlace).town, near].filter(Boolean).join(' · ')
      }
      quote={quote}
      reason={
        web && askWhy ? (
          <ReasonLine reason={reason ?? t('less.title')} lines={1} onWhy={askWhy} />
        ) : reason ? (
          <ReasonLine reason={reason} lines={1} />
        ) : reserve ? (
          // The line of a neighbour's label, kept free.
          <ThemedText variant="captionStrong" accessibilityElementsHidden importantForAccessibility="no">
            {'\u00A0'}
          </ThemedText>
        ) : null
      }
      tier={teaser?.firstTier}
      brand={teaser?.brand}
      giveaway={giveaway}
      signal={signal}
      dimmed={!fits}
      label={fits ? undefined : event ? unfitLabel(event, clock, signal) : unfitPlaceLabel(item as FeedPlace, signal)}
      onOpen={onOpen && (() => onOpen(why))}
      actions={event ? eventActions(event, inPlan, share, askWhy, here) : placeActions(item as FeedPlace, inPlan, share, askWhy, here)}
    />
  );
});

/**
 * The lead of Entdecken: the top pick as one big poster card (when there is no Wochenend-Drop to lead with).
 * Its picture moves a little slower than the page (`parallax`, driven by `scrollY` on the UI thread), which gives the
 * top of the page depth. Purpose: spatial. Reduce Motion: the picture is still. iOS: zooms into the detail page.
 * shortcut: a stock photo stays still too, the moving layer would crop its credit tag; give `Media` a separate credit
 * component to lift that.
 */
export const LeadCard = memo(function LeadCard({
  item,
  age,
  reason: why,
  signal,
  scrollY,
  onOpen,
  onWhy,
}: {
  item: FeedItem;
  age: number | undefined;
  reason?: Reason;
  signal?: string[];
  scrollY: SharedValue<number>;
  onOpen?: (reason: Reason | undefined) => void;
  /** The long-press menu (iOS, Android) opens "Warum sehe ich das?" (`why-sheet.tsx`); on the web the reason line does. */
  onWhy?: (item: FeedItem, reason: Reason | undefined) => void;
}) {
  const reduce = useReducedMotion();
  const still = reduce || (!item.noImage && !!item.image && !!item.credit);
  const inPlan = useInPlan(item._id);
  const share = useShareLink();
  const fits = fitsAge(item, age);
  const near = useNearText(item.place);
  const dim = fits ? undefined : { opacity: unfitOpacity };
  const teaser = teaserFor(item.deal, age);
  const tier = teaser?.firstTier;
  const giveaway = useOpenGiveaway(item);
  const dealState = useDealState(item.deal, item.place?._id, item.startsAt);
  const clock = useNow();
  const reason = useLiveLabel(item, clock) ?? reasonText(why) ?? proofText(item.proof);
  const stub = stubOf(item, clock);
  const askWhy = onWhy && (() => onWhy(item, why));
  const actions = eventActions(item, inPlan, share, askWhy, useHere(item));
  const { onLongPress, menu } = useCardMenu(actions);
  const height = useSharedValue(0);
  const drift = useAnimatedStyle(() => {
    if (still) return {};
    // The picture is drawn `scale` times too large; it may travel as far as that extra room, never further.
    const room = (height.get() * (parallax.scale - 1)) / 2;
    return { transform: [{ translateY: interpolate(scrollY.get() * parallax.factor, [-room, room], [-room, room], 'clamp') }, { scale: parallax.scale }] };
  });
  return (
    // iOS: after a few events opened by tap, the long-press peek (`EventDetail` counts them).
    <>
      <TipSpot tip="peek" symbol="hand.point.up.left" when={ios && count('peek') >= PEEK_AFTER}>
        <Link href={eventHref(item._id)} onPress={onOpen && (() => onOpen(why))} asChild>
          <Link.Trigger>
            <Touchable style={cardSurface} onLongPress={onLongPress} accessibilityLabel={fits ? undefined : unfitLabel(item, clock, signal)}>
              <Link.AppleZoom>
                {/* One style object: the zoom link refuses an array on its child. */}
                <View style={{ overflow: 'hidden', ...dim }} onLayout={(e) => height.set(e.nativeEvent.layout.height)}>
                  <Animated.View style={drift}>
                    <Media image={item.noImage ? null : item.image} credit={item.credit} crop={item.crop} kind="event" seed={item._id} categories={item.categories} aspect={leadCard.aspect} />
                  </Animated.View>
                </View>
              </Link.AppleZoom>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, paddingRight: space.sm }}>
                <View style={[{ flex: 1, gap: space.xs }, dim]}>
                  {web && askWhy ? <ReasonLine reason={reason ?? t('less.title')} onWhy={askWhy} /> : reason ? <ReasonLine reason={reason} /> : null}
                  {/* The name in two lines at most, then "…": the page has it whole. Its subtitle is one quiet line. */}
                  <ThemedText variant="title" numberOfLines={2}>
                    {item.title}
                  </ThemedText>
                  {item.subtitle ? (
                    <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
                      {item.subtitle}
                    </ThemedText>
                  ) : null}
                  <EventMeta time={stub.time} where={[stub.day, item.place?.name, item.place?.town, near].filter(Boolean).join(' · ')} />
                  <CrewSignal names={signal} compact />
                </View>
                <PlanToggle item={item} />
              </View>
              {giveaway || tier ? <View style={dim}>{giveaway ? <GiveawayHem {...giveaway} /> : tier ? <DealHem tier={tier} dealState={dealState} brand={teaser?.brand} /> : null}</View> : null}
            </Touchable>
          </Link.Trigger>
          <Link.Preview />
          {linkMenu(actions)}
        </Link>
      </TipSpot>
      {menu}
    </>
  );
});

/**
 * The feed's one row, the other of its two shapes: time in the display font, thumbnail, title, where, one line of facts
 * (price, deal) and the +. Every event of the day is one, whatever its ranking.
 * A place (with "Orte" picked) is the same row without a time; its + puts the place into the plan.
 * iOS: long-press peeks the detail with quick actions. Outside the viewer's age it is greyed and says why.
 */
export const FeedRow = memo(function FeedRow({
  item,
  age,
  tz,
  day,
  swipeTip,
  why,
  dated,
  signal,
  onWhy,
}: {
  /** A Place in a list the ranking ordered: its long-press menu (iOS, Android) opens "Warum sehe ich das?". */
  onWhy?: (item: FeedPlace) => void;
  item: FeedItem | FeedPlace;
  age: number | undefined;
  /** Crew members who have this on their radar, from the screen's one `useSignals`. */
  signal?: string[];
  /** The region's time zone, for a place's hours. */
  tz?: string;
  /** A place on Entdecken: where the picked day begins. Its deal is that day's, so "Läuft jetzt" shows only on today's page. Unset: the deal is now's. */
  day?: number;
  /** An entry of a curated list: the author's one sentence on why it is on it, whole, under the row's facts. */
  why?: string;
  /** A list that is not one day's (a curated list): an event's row names its date before the place. */
  dated?: boolean;
  /** The day's first event row: where the swipe is taught. */
  swipeTip?: boolean;
}) {
  // Once + is known (the welcome card is gone): the faster way, on the row itself. Web has no swipe.
  const welcome = useTip('intro');
  const event = 'startsAt' in item ? item : null;
  const inPlan = useInPlan(item._id);
  const share = useShareLink();
  const fits = fitsAge(item, age);
  const near = useNearText(event ? event.place : (item as FeedPlace));
  const tier = teaserFor(item.deal, age)?.firstTier;
  const giveaway = useOpenGiveaway(event);
  // A moving clock, so "Gleich los" turns into "Läuft gerade" on a row left on screen.
  const clock = useNow();
  const facts = event
    ? [
        // Greyed never goes without its reason (docs/tech/AGE.md).
        ...(fits ? [] : ageWords(event)),
        formatPrice(event, true),
        near,
        event.isSample ? t('feed.sample') : null,
      ]
    : [...(fits ? [] : ageWords(item)), mayDiffer(item as FeedPlace, clock, tz, day), near, item.isFree ? t('feed.free') : null];
  // The row's one live label leads its facts ("Heute was los · Gleich los · 5 €"); a greyed row says only why it is grey.
  const live = useLiveLabel(item, clock);
  const dealState = useDealState(item.deal, event ? event.place?._id : item._id, event ? event.startsAt : day);
  // A long run on a day it is open says how long it still runs, not that it is on: "läuft noch bis 11.1. · 8 €".
  const long = event?.longUntil != null;
  const state = !event ? null : !long ? phaseLabel(event, clock) : event.runsUntil == null ? t('feed.runsUntil', { date: formatDayMonth(event.longUntil!) }) : null;
  const fact = [fits && live, state, ...facts].filter(Boolean).join(' · ');
  // Large text: the time moves into the text column and the thumbnail goes, so the words keep the width; each line may wrap once.
  const large = useLargeText();
  const time = event ? (
    // The time is what people scan for. A least width, so the thumbnails below each other line up.
    <ThemedText variant="displayStub" maxFontSizeMultiplier={stubMaxScale} style={{ minWidth: large ? undefined : timelineRow.time, fontVariant: ['tabular-nums'] }}>
      {/* A long run without a time of its own: its last day, not the weekday a festival's "bis So." names. */}
      {long && event.runsUntil != null ? t('feed.until', { when: formatDayMonth(event.runsUntil) }) : stubOf(event, clock).time}
    </ThemedText>
  ) : null;
  const here = useHere(item);
  const actions = event ? eventActions(event, inPlan, share, undefined, here) : placeActions(item as FeedPlace, inPlan, share, onWhy && (() => onWhy(item as FeedPlace)), here);
  const { onLongPress, menu } = useCardMenu(actions);
  const row = (
    <Link href={event ? eventHref(event._id) : placeHref(item._id)} asChild>
      <Link.Trigger>
        <Touchable
          row
          onLongPress={onLongPress}
          accessibilityLabel={fits ? undefined : event ? unfitLabel(event, clock, signal) : unfitPlaceLabel(item as FeedPlace, signal)}
          style={{ ...cardSurface, padding: space.md, paddingRight: space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }, fits ? null : { opacity: unfitOpacity }]}>
              {large ? null : time}
              {large ? null : (
                // Concentric with the card: its radius (xl) minus the row's padding (md).
                <View style={{ width: timelineRow.thumb, borderRadius: radius.sm, borderCurve: 'continuous', overflow: 'hidden' }}>
                  <Media image={thumbImage(item)} crop={item.crop} kind={event ? 'event' : 'place'} seed={item._id} categories={item.categories} aspect={1} />
                </View>
              )}
              <View style={{ flex: 1, gap: space.xxs }}>
                {large ? time : null}
                <ThemedText variant="headline" numberOfLines={large ? 3 : 2}>
                  {event ? event.title : (item as FeedPlace).name}
                </ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={large ? 2 : 1}>
                  {event ? [dated && formatDayDate(event.startsAt), event.place?.name, event.place?.town].filter(Boolean).join(' · ') : [placeMeta(item as FeedPlace, clock, tz, day), (item as FeedPlace).town].filter(Boolean).join(' · ')}
                </ThemedText>
                {/* One event on several dates is one row; its later ones in a quiet line (mock-up termine.html). */}
                {event && 'also' in event && event.also ? (
                  <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={large ? 2 : 1}>
                    {alsoLine(event.also, event.startsAt)}
                  </ThemedText>
                ) : null}
                {fact ? (
                  // The walking distance arrives once the location is known: it cross-fades in, row by row in place.
                  <Swap id={fact}>
                    <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={large ? 2 : 1} style={{ fontVariant: ['tabular-nums'] }}>
                      {fact}
                    </ThemedText>
                  </Swap>
                ) : null}
                {why ? <ThemedText variant="subhead">{why}</ThemedText> : null}
                {giveaway ? <GiveawayLine text={giveaway.short} /> : tier ? <DealLine compact tier={tier} dealState={dealState} /> : null}
              </View>
            </View>
            <PlanToggle item={item} />
          </View>
          {/* Under the row, the card's whole width: beside the thumbnail the sentence would lose its end. */}
          <CrewSignal names={signal} compact style={{ marginTop: space.sm, paddingRight: space.sm, opacity: fits ? 1 : unfitOpacity }} />
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {linkMenu(actions)}
    </Link>
  );
  // Swipe right: the + without aiming for it, on events and places alike.
  return (
    <>
      <TipSpot tip="swipe" symbol="hand.draw" when={!!swipeTip && !welcome && process.env.EXPO_OS !== 'web'}>
        <SwipeAction
          edge="start"
          icon={inPlan ? 'minus' : 'addToPlan'}
          label={t(inPlan ? 'common.remove' : 'plan.add')}
          onAction={() => {
            learn('swipe');
            addToPlan(item._id, event ? undefined : 'place', faceOf(item));
          }}>
          {row}
        </SwipeAction>
      </TipSpot>
      {menu}
    </>
  );
});

// A skeleton bar is as tall as the line of text it stands for.
const bar = { label: type.label.lineHeight, title: type.title.lineHeight, headline: type.headline.lineHeight, subhead: type.subhead.lineHeight, stub: type.displayStub.lineHeight };

/** Entdecken while it loads, in the shape of the page: context line, lead, a rail, the first rows of the timeline. */
export function FeedSkeleton({ compact }: { /** The desk's list: compact rows, no lead card and no rail. */ compact?: boolean }) {
  if (compact)
    return (
      <View style={{ gap: space.lg }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Skeleton width={timelineRow.thumb} height={timelineRow.thumb} />
            <View style={{ flex: 1, gap: space.sm }}>
              <Skeleton width="75%" height={bar.headline} />
              <Skeleton width="45%" height={bar.subhead} />
            </View>
          </View>
        ))}
      </View>
    );
  return (
    <View style={{ gap: space.xl }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ gap: space.lg }}>
        <Skeleton width="55%" height={bar.label} />
        <View style={cardSurface}>
          <View style={{ aspectRatio: leadCard.aspect, backgroundColor: colors.fill }} />
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Skeleton width="70%" height={bar.title} />
            <Skeleton width="45%" height={bar.subhead} />
          </View>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <Skeleton width="40%" height={bar.title} />
        <View style={{ flexDirection: 'row', gap: space.md, overflow: 'hidden' }}>
          {[0, 1].map((i) => (
            <View key={i} style={{ ...cardSurface, width: railCard }}>
              <View style={{ aspectRatio: planCard.poster, backgroundColor: colors.fill }} />
              <View style={{ padding: space.md, gap: space.sm }}>
                <Skeleton width="80%" height={bar.headline} />
                <Skeleton width="55%" height={bar.subhead} />
              </View>
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }}>
            <Skeleton width={timelineRow.time} height={bar.stub} />
            <Skeleton width={timelineRow.thumb} height={timelineRow.thumb} />
            <View style={{ flex: 1, gap: space.sm }}>
              <Skeleton width="75%" height={bar.headline} />
              <Skeleton width="45%" height={bar.subhead} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Same shape as a card, so loading → content doesn't jump. */
export function EventCardSkeleton() {
  return (
    <View style={cardSurface}>
      <View style={{ aspectRatio: detailArt, backgroundColor: colors.fill }} />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <Skeleton width="70%" height={bar.title} />
        <Skeleton width="45%" height={bar.subhead} />
      </View>
    </View>
  );
}
