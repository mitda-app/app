import type { FunctionReturnType } from 'convex/server';
import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor, fitsAge } from '@convex/lib/age';
import type { Reason } from '@convex/lib/rank';
import { Badge } from '@/components/badge';
import { cardSurface } from '@/components/card';
import { hoursLabel } from '@/components/hours';
import { Icon } from '@/components/icon';
import { DealSticker, KindPill, Media, type Credit, type Kind } from '@/components/media';
import { Swap } from '@/components/motion';
import { Skeleton } from '@/components/skeleton';
import { SwipeAction } from '@/components/swipe-action';
import { TipSpot } from '@/components/tip';
import { CrewSignal } from '@/screens/crew';
import { useCity } from '@/hooks/use-city';
import { useNearText } from '@/hooks/use-near';
import { phaseLabel, useDealState, useLiveLabel } from '@/hooks/use-tonight';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, icons, iconSize, leadCard, parallax, pop, radius, railCard, space, spring, timelineRow, unfitOpacity, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { formatDay, formatPrice, formatRun, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { togglePlan, usePlanTray } from '@/utils/plan-tray';
import { openInMaps, shareLink } from '@/utils/share';
import { count, learn, useTip } from '@/utils/tips';

export type FeedItem = FunctionReturnType<typeof api.feed.list>[number];
export type FeedPlace = FunctionReturnType<typeof api.feed.places>[number];
export type Teaser = { firstTier: { minGroupSize: number; perk: string } | null } | null;

/** The teaser this viewer gets (docs/tech/AGE.md): the deal, its alcohol-free variant when too young, or none. */
export const teaserFor = (deal: FeedItem['deal'], age: number | undefined): Teaser => (deal ? (dealFor(deal, age)?.deal ?? null) : null);

/** "Regen erwartet" / "Perfektes Wetter" on outdoor cards (docs/tech/WEATHER.md). */
const weatherLabel = (w: FeedItem['weather']) => (w === 'rain' ? t('feed.weatherRain') : w === 'sun' ? t('feed.weatherSun') : w === 'cold' ? t('feed.weatherCold') : null);

/** A pick's reason line: words, or "Dein Ding" with the category as a tag. */
export type ReasonLabel = string | { text: string; tag: string };

/** Why something is recommended, in words (docs/tech/RANKING.md). The crew has its own line (CrewSignal). */
export const reasonText = (reason: Reason | undefined): ReasonLabel | undefined =>
  !reason
    ? undefined
    : reason.kind === 'tier' || reason.kind === 'follow' || reason.kind === 'explore'
      ? t(`feed.reason.${reason.kind}`)
      : reason.kind === 'hype'
        ? t(`proof.${reason.level}`)
        : { text: t('feed.reason.interest'), tag: t(`category.${reason.category as keyof Strings['category']}`, { defaultValue: reason.category }) };

/** The reason line of a pick. Live: the hype level can move up while the card is on screen, so it cross-fades. */
function ReasonLine({ reason, lines }: { reason: ReasonLabel; lines?: number }) {
  const text = typeof reason === 'string' ? reason : reason.text;
  return (
    <Swap id={typeof reason === 'string' ? reason : `${reason.text}·${reason.tag}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' }}>
      <ThemedText variant="captionStrong" tone="secondaryLabel" numberOfLines={lines}>
        {text}
      </ThemedText>
      {typeof reason === 'string' ? null : <Badge label={reason.tag} />}
    </Swap>
  );
}

/** The card's social-proof label (docs/tech/HYPE.md). It takes the reason's line when there is no reason: one line, one label. */
const proofText = (proof: FeedItem['proof']) => (proof ? t(`proof.${proof}`) : undefined);

/** Toggles the event (or, with `kind`, the place) in the plan tray; one haptic, the icon swap is the visual. */
export function addToPlan(id: string, kind?: 'place') {
  const result = togglePlan(id, kind);
  if (result === 'full') haptic.error();
  else haptic.select();
  // The first + is what Entdecken's intro tip explains: done.
  if (result === 'added') learn('intro');
  return result;
}

const ios = process.env.EXPO_OS === 'ios';
/** Events opened by tap before the long-press peek is taught. */
export const PEEK_AFTER = 3;
const eventHref = (id: string) => ({ pathname: '/e/[id]', params: { id } }) as const;
const placeHref = (id: string) => ({ pathname: '/p/[id]', params: { id } }) as const;

/** "Offen bis 2 · Bar · Club · €€"; unknown hours go last, where a short card may cut them off. */
const placeMeta = (item: FeedPlace) =>
  [
    item.hours && hoursLabel(item.hours),
    ...item.categories.map((c) => t(`category.${c as keyof Strings['category']}`, { defaultValue: c })),
    '€'.repeat(item.priceLevel),
    !item.hours && hoursLabel(null),
  ]
    .filter(Boolean)
    .join(' · ');

/** The two halves of a card's ticket stub: "20:00" and "Fr.", or only "bis So" for an event that is simply on (`formatRun`). */
const stubOf = (item: { startsAt: number; endsAt?: number | null; runsUntil?: number | null }) => {
  const run = formatRun(item);
  // Within the hour, and while it is on, the day is said as "Gleich los" / "Läuft gerade" (docs/tech/HYPE.md "Live signals").
  return run ? { time: run, day: null } : { time: formatTime(item.startsAt), day: phaseLabel(item) ?? formatDay(item.startsAt) };
};

/** What a screen reader hears for an event outside the viewer's age: the grey alone says nothing. */
const unfitLabel = (item: FeedItem) => [item.title, stubOf(item).day, stubOf(item).time, item.place?.name, t('feed.ageNoFit')].filter(Boolean).join(', ');

/** The long-press menu of an event (iOS). A function, not a component: `Link` looks for `Link.Menu` among its own children. */
/** The maps search for a place: its name and its town, else the region's city; the pin keeps it exact. */
const mapsTo = (place: { name: string; town: string | null; lat: number; lng: number }, city: string | undefined) =>
  openInMaps(`${place.name}, ${place.town ?? city ?? 'Chemnitz'}`, place);
const eventMenu = (item: FeedItem, inPlan: boolean, city: string | undefined, /** A pick: "Warum sehe ich das?" with "Weniger davon". */ onWhy?: () => void) => (
  <Link.Menu>
    {onWhy ? <Link.MenuAction title={t('less.title')} icon="questionmark.circle" onPress={onWhy} /> : null}
    <Link.MenuAction title={inPlan ? t('plan.remove') : t('plan.add')} icon={inPlan ? 'minus.circle' : 'plus.circle'} onPress={() => addToPlan(item._id)} />
    <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(`/e/${item._id}`, item.title)} />
    {item.place ? <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => mapsTo(item.place!, city)} /> : null}
  </Link.Menu>
);
const placeMenu = (item: FeedPlace, inPlan: boolean, city: string | undefined) => (
  <Link.Menu>
    <Link.MenuAction title={inPlan ? t('plan.remove') : t('plan.add')} icon={inPlan ? 'minus.circle' : 'plus.circle'} onPress={() => addToPlan(item._id, 'place')} />
    <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(`/p/${item._id}`, item.name)} />
    <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => mapsTo(item, city)} />
  </Link.Menu>
);

/**
 * The + of an event: puts it into the plan tray or takes it out. The icon swap is the state; on a press it also
 * moves once (MOTION.md "Symbol effects"): iOS bounces the SF Symbol, Android and web scale it from `pop.from` to 1
 * with `spring.expressiveFast`. Purpose: feedback. Reduce Motion: only the swap. The haptic is `addToPlan`'s.
 */
export function PlanToggle({ id, kind }: { id: string; /** A place goes into a plan too (docs/tech/SHARING.md "Places in a plan"). */ kind?: 'place' }) {
  const brand = useBrand();
  const inPlan = usePlanTray().includes(id);
  const reduce = useReducedMotion();
  // Only after a press: a + that scrolls into view must not bounce.
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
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
        const result = addToPlan(id, kind);
        if (result === 'full') return;
        if (ios) setPressed(true);
        else scale.set(withSequence(withTiming(pop.from, { duration: 0 }), withSpring(1, spring.expressiveFast)));
      }}
      style={{ width: control.md, height: control.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full }}>
      <Animated.View style={popped}>
        {/* The outline and the filled glyph cross-fade (expo-symbols has no replace effect); the first frame is still. */}
        <Swap id={inPlan ? 1 : 0}>
          {/* SymbolView directly, from the same `icons` map: `Icon` has no symbol effect. */}
          <SymbolView
            name={icons[inPlan ? 'inPlan' : 'addToPlan']}
            size={iconSize.hero}
            tintColor={(inPlan ? brand.selected : colors.secondaryLabel) as string}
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
 * The shared card: picture on top (with the kind pill and the deal sticker), then title, one meta line, the deal.
 * Hierarchy: picture → title → when/where → deal → small facts. `noImage` entries get the same body without a picture.
 */
export function CardFrame({
  kind,
  id,
  title,
  image,
  credit,
  noImage,
  categories,
  deal,
  meta,
  facts,
  signal,
  reason,
  dealState,
  trailing,
  dimmed,
  zoom,
}: {
  kind: Kind;
  id: string;
  title: string;
  image: string | null;
  credit?: Credit | null;
  noImage: boolean;
  categories: string[];
  deal: Teaser;
  meta: ReactNode;
  facts?: ReactNode;
  /** Crew members who have this on their radar (docs/tech/SOCIAL.md "Friend signals"). */
  signal?: string[];
  /** Why it ranks high for this viewer; only where the order is by ranking. */
  reason?: string;
  /** What the deal is doing right now, in front of its line: "Fast weg", "Läuft jetzt", "Heute ab 21 Uhr" (`useDealState`). */
  dealState?: string;
  trailing: ReactNode;
  /** Outside the viewer's age: picture and text are greyed, the + isn't. Not on the Touchable: its press feedback owns opacity on web. */
  dimmed?: boolean;
  /** iOS: the picture zooms into the detail page's hero. Only inside a `Link` (the dashboard preview has none). */
  zoom?: boolean;
}) {
  const brand = useBrand();
  const tier = deal?.firstTier;
  const picture = (
    <View style={dimmed ? { opacity: unfitOpacity } : undefined}>
      <Media image={image} credit={credit} kind={kind} seed={id} categories={categories}>
        <KindPill kind={kind} onMedia />
        {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
      </Media>
    </View>
  );
  return (
    <>
      {noImage ? null : zoom ? <Link.AppleZoom>{picture}</Link.AppleZoom> : picture}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, paddingRight: space.sm }}>
        <View style={{ flex: 1, gap: space.xs, opacity: dimmed ? unfitOpacity : 1 }}>
          {noImage ? <KindPill kind={kind} /> : null}
          {reason ? (
            // Live: the hype level can move up while the card is on screen.
            <Swap id={reason}>
              <ThemedText variant="captionStrong" tone="secondaryLabel">
                {reason}
              </ThemedText>
            </Swap>
          ) : null}
          <ThemedText variant="title">{title}</ThemedText>
          {meta}
          {tier ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="deal" size="inline" color={brand.dealText} />
              {/* The deal's state arrives or changes with the clock: the line cross-fades in place. */}
              <Swap id={dealState ?? ''} style={{ flex: 1 }}>
                <ThemedText variant="label" tone="dealText">
                  {[dealState, t('feed.deal', { count: tier.minGroupSize, perk: tier.perk })].filter(Boolean).join(' · ')}
                </ThemedText>
              </Swap>
            </View>
          ) : null}
          <CrewSignal names={signal} compact />
          {facts}
        </View>
        {trailing}
      </View>
    </>
  );
}

/**
 * Event card. The + puts it in the plan tray. iOS: long-press peeks the detail with quick actions.
 * `age` is the viewer's: an event outside it is greyed (the age badge says why) and still opens.
 */
export function EventCard({ item, age, signal, reason }: { item: FeedItem; age: number | undefined; signal?: string[]; reason?: string }) {
  const inPlan = usePlanTray().includes(item._id);
  const { city } = useCity();
  const price = formatPrice(item);
  const fits = fitsAge(item, age);
  const near = useNearText(item.place);
  // One label per card (docs/tech/HYPE.md "Live signals"): what is live tonight → why it ranks → its social proof.
  const live = useLiveLabel(item);
  const dealState = useDealState(item.deal, item.place?._id, item.startsAt);

  return (
    <Link href={eventHref(item._id)} asChild>
      <Link.Trigger>
        <Touchable style={cardSurface} accessibilityLabel={fits ? undefined : unfitLabel(item)}>
          <CardFrame
            zoom
            dimmed={!fits}
            kind="event"
            id={item._id}
            title={item.title}
            image={item.image}
            credit={item.credit}
            noImage={item.noImage}
            categories={item.categories}
            deal={teaserFor(item.deal, age)}
            dealState={dealState}
            signal={signal}
            reason={live ?? reason ?? proofText(item.proof)}
            meta={
              // The time is the one thing in the display font: it is what people scan for.
              <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ fontVariant: ['tabular-nums'] }}>
                  {stubOf(item).time}
                </ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
                  {[stubOf(item).day, item.place?.name, item.place?.town, near].filter(Boolean).join(' · ')}
                </ThemedText>
              </View>
            }
            facts={
              price != null || item.ageMin != null || item.ageMax != null || item.isSample || item.weather || item.solo || item.awareness ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                  {price != null ? <Badge label={price} /> : null}
                  {item.ageMin != null ? <Badge label={t('feed.age', { age: item.ageMin })} /> : null}
                  {item.ageMax != null ? <Badge label={t('feed.ageMax', { age: item.ageMax })} /> : null}
                  {item.solo ? <Badge label={t('feed.solo')} /> : null}
                  {item.awareness ? <Badge label={t('awareness.badge')} /> : null}
                  {item.weather ? <Badge label={weatherLabel(item.weather)!} /> : null}
                  {item.isSample ? <Badge label={t('feed.sample')} muted /> : null}
                </View>
              ) : null
            }
            trailing={<PlanToggle id={item._id} />}
          />
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {eventMenu(item, inPlan, city?.name)}
    </Link>
  );
}

/** Place card: same frame, no time. The + puts it in the plan tray like an event (the plan then asks "Wann?"). */
export function PlaceCard({ item, age, signal, reason }: { item: FeedPlace; age: number | undefined; signal?: string[]; reason?: string }) {
  const inPlan = usePlanTray().includes(item._id);
  const { city } = useCity();
  const near = useNearText(item);
  const live = useLiveLabel(item);
  const dealState = useDealState(item.deal, item._id);
  return (
    <Link href={placeHref(item._id)} asChild>
      <Link.Trigger>
        <Touchable style={cardSurface}>
          <CardFrame
            zoom
            kind="place"
            id={item._id}
            title={item.name}
            image={item.image}
            credit={item.credit}
            noImage={item.noImage}
            categories={item.categories}
            deal={teaserFor(item.deal, age)}
            dealState={dealState}
            signal={signal}
            reason={live ?? reason ?? proofText(item.proof)}
            meta={
              <ThemedText variant="subhead" tone="secondaryLabel">
                {[placeMeta(item), item.town, near].filter(Boolean).join(' · ')}
              </ThemedText>
            }
            facts={
              item.weather || item.solo || item.awareness ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                  {item.solo ? <Badge label={t('feed.solo')} /> : null}
                  {item.awareness ? <Badge label={t('awareness.badge')} /> : null}
                  {item.weather ? <Badge label={weatherLabel(item.weather)!} /> : null}
                </View>
              ) : null
            }
            trailing={<PlanToggle id={item._id} kind="place" />}
          />
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {placeMenu(item, inPlan, city?.name)}
    </Link>
  );
}

/**
 * The poster card, one of the feed's two shapes (the other is `FeedRow`): picture, why, title, when and where.
 * Sits in a `Rail` (`railCard` wide, as tall as its neighbours when wrapped in a `StaggerIn`). An event or a place.
 * iOS: the picture zooms into the detail page; long-press peeks it. Outside the viewer's age it is greyed.
 */
export function PickCard({
  item,
  age,
  reason: why,
  signal,
  onOpen,
  onWhy,
}: {
  item: FeedItem | FeedPlace;
  age: number | undefined;
  reason?: ReasonLabel;
  signal?: string[];
  /** Called when the card is opened (the pick counts, docs/tech/CONVERSION.md). */
  onOpen?: () => void;
  /** A pick of the "Für dich" rail: the long-press menu (iOS) opens "Warum sehe ich das?" (`why-sheet.tsx`). */
  onWhy?: () => void;
}) {
  const event = 'startsAt' in item ? item : null;
  const inPlan = usePlanTray().includes(item._id);
  const { city } = useCity();
  const fits = !event || fitsAge(event, age);
  const near = useNearText(event ? event.place : (item as FeedPlace));
  const dim = fits ? undefined : { opacity: unfitOpacity };
  const tier = teaserFor(item.deal, age)?.firstTier;
  const reason = useLiveLabel(item) ?? why ?? proofText(item.proof);
  return (
    <Link href={event ? eventHref(event._id) : placeHref(item._id)} onPress={onOpen} asChild>
      <Link.Trigger>
        <Touchable style={{ ...cardSurface, width: railCard, flexGrow: 1 }} accessibilityLabel={event && !fits ? unfitLabel(event) : undefined}>
          <Link.AppleZoom>
            <View style={dim}>
              <Media image={item.noImage ? null : item.image} credit={item.credit} kind={event ? 'event' : 'place'} seed={item._id} categories={item.categories} aspect={1.6}>
                {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
              </Media>
            </View>
          </Link.AppleZoom>
          <View style={[{ padding: space.md, gap: space.xxs }, dim]}>
            {reason ? <ReasonLine reason={reason} lines={1} /> : null}
            <ThemedText variant="headline" numberOfLines={2}>
              {event ? event.title : (item as FeedPlace).name}
            </ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
              {event
                ? [[stubOf(event).day, stubOf(event).time].filter(Boolean).join(' '), event.place?.name, event.place?.town].filter(Boolean).join(' · ')
                : [near, (item as FeedPlace).town, placeMeta(item as FeedPlace)].filter(Boolean).join(' · ')}
            </ThemedText>
            <CrewSignal names={signal} compact />
          </View>
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {event ? eventMenu(event, inPlan, city?.name, onWhy) : placeMenu(item as FeedPlace, inPlan, city?.name)}
    </Link>
  );
}

/**
 * The lead of Entdecken: the top pick as one big poster card (when there is no Wochenend-Drop to lead with).
 * Its picture moves a little slower than the page (`parallax`, driven by `scrollY` on the UI thread), which gives the
 * top of the page depth. Purpose: spatial. Reduce Motion: the picture is still. iOS: zooms into the detail page.
 * shortcut: a stock photo stays still too, the moving layer would crop its credit tag; give `Media` a separate credit
 * component to lift that.
 */
export function LeadCard({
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
  reason?: ReasonLabel;
  signal?: string[];
  scrollY: SharedValue<number>;
  onOpen?: () => void;
  /** The long-press menu (iOS) opens "Warum sehe ich das?" (`why-sheet.tsx`). */
  onWhy?: () => void;
}) {
  const reduce = useReducedMotion();
  const still = reduce || (!item.noImage && !!item.image && !!item.credit);
  const inPlan = usePlanTray().includes(item._id);
  const { city } = useCity();
  const fits = fitsAge(item, age);
  const near = useNearText(item.place);
  const dim = fits ? undefined : { opacity: unfitOpacity };
  const tier = teaserFor(item.deal, age)?.firstTier;
  const reason = useLiveLabel(item) ?? why ?? proofText(item.proof);
  const height = useSharedValue(0);
  const drift = useAnimatedStyle(() => {
    if (still) return {};
    // The picture is drawn `scale` times too large; it may travel as far as that extra room, never further.
    const room = (height.get() * (parallax.scale - 1)) / 2;
    return { transform: [{ translateY: interpolate(scrollY.get() * parallax.factor, [-room, room], [-room, room], 'clamp') }, { scale: parallax.scale }] };
  });
  return (
    // iOS: after a few events opened by tap, the long-press peek (`EventDetail` counts them).
    <TipSpot tip="peek" symbol="hand.point.up.left" when={ios && count('peek') >= PEEK_AFTER}>
      <Link href={eventHref(item._id)} onPress={onOpen} asChild>
        <Link.Trigger>
          <Touchable style={cardSurface} accessibilityLabel={fits ? undefined : unfitLabel(item)}>
            <Link.AppleZoom>
              {/* One style object: the zoom link refuses an array on its child. */}
              <View style={{ overflow: 'hidden', ...dim }} onLayout={(e) => height.set(e.nativeEvent.layout.height)}>
                <Animated.View style={drift}>
                  <Media image={item.noImage ? null : item.image} credit={item.credit} kind="event" seed={item._id} categories={item.categories} aspect={leadCard.aspect} />
                </Animated.View>
                {/* Outside the moving layer: the sticker belongs to the card, not to the picture. */}
                {tier ? (
                  <View style={{ position: 'absolute', top: space.md, right: space.md }}>
                    <DealSticker minGroupSize={tier.minGroupSize} />
                  </View>
                ) : null}
              </View>
            </Link.AppleZoom>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, paddingRight: space.sm }}>
              <View style={[{ flex: 1, gap: space.xs }, dim]}>
                {reason ? <ReasonLine reason={reason} /> : null}
                <ThemedText variant="title" numberOfLines={3}>
                  {item.title}
                </ThemedText>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                  <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ fontVariant: ['tabular-nums'] }}>
                    {stubOf(item).time}
                  </ThemedText>
                  <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
                    {[stubOf(item).day, item.place?.name, item.place?.town, near].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
                <CrewSignal names={signal} compact />
              </View>
              <PlanToggle id={item._id} />
            </View>
          </Touchable>
        </Link.Trigger>
        <Link.Preview />
        {eventMenu(item, inPlan, city?.name, onWhy)}
      </Link>
    </TipSpot>
  );
}

/**
 * The feed's one row, the other of its two shapes: time in the display font, thumbnail, title, where, one line of facts
 * (price, deal) and the +. Every event of the day is one, whatever its ranking.
 * A place (with "Orte" picked) is the same row without a time; its + puts the place into the plan.
 * iOS: long-press peeks the detail with quick actions. Outside the viewer's age it is greyed and says why.
 */
export function FeedRow({ item, age, swipeTip }: { item: FeedItem | FeedPlace; age: number | undefined; /** The day's first event row: where the swipe is taught. */ swipeTip?: boolean }) {
  // Once + is known (the welcome card is gone): the faster way, on the row itself. Web has no swipe.
  const welcome = useTip('intro');
  const brand = useBrand();
  const event = 'startsAt' in item ? item : null;
  const inPlan = usePlanTray().includes(item._id);
  const { city } = useCity();
  const fits = !event || fitsAge(event, age);
  const near = useNearText(event ? event.place : (item as FeedPlace));
  const tier = teaserFor(item.deal, age)?.firstTier;
  const facts = event
    ? [
        // Greyed never goes without its reason (docs/tech/AGE.md).
        !fits && event.ageMin != null ? t('feed.age', { age: event.ageMin }) : null,
        !fits && event.ageMax != null ? t('feed.ageMax', { age: event.ageMax }) : null,
        formatPrice(event),
        near,
        event.isSample ? t('feed.sample') : null,
      ]
    : [near, item.isFree ? t('feed.free') : null];
  // The row's one live label leads its facts ("Heute was los · Gleich los · 5 €"); a greyed row says only why it is grey.
  const live = useLiveLabel(item);
  const dealState = useDealState(item.deal, event ? event.place?._id : item._id, event?.startsAt);
  const fact = [fits && live, event && phaseLabel(event), ...facts].filter(Boolean).join(' · ');
  const row = (
    <Link href={event ? eventHref(event._id) : placeHref(item._id)} asChild>
      <Link.Trigger>
        <Touchable
          row
          accessibilityLabel={event && !fits ? unfitLabel(event) : undefined}
          style={{ ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, paddingRight: space.xs }}>
          <View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }, fits ? null : { opacity: unfitOpacity }]}>
            {event ? (
              // The time is what people scan for. A least width, so the thumbnails below each other line up.
              <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ minWidth: timelineRow.time, fontVariant: ['tabular-nums'] }}>
                {stubOf(event).time}
              </ThemedText>
            ) : null}
            <View style={{ width: timelineRow.thumb, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
              {/* A stock photo needs its credit, which nobody can read at this size: those get the brand art here. */}
              <Media image={item.noImage || item.credit ? null : item.image} kind={event ? 'event' : 'place'} seed={item._id} categories={item.categories} aspect={1} />
            </View>
            <View style={{ flex: 1, gap: space.xxs }}>
              <ThemedText variant="headline" numberOfLines={2}>
                {event ? event.title : (item as FeedPlace).name}
              </ThemedText>
              <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
                {event ? [event.place?.name, event.place?.town].filter(Boolean).join(' · ') : [placeMeta(item as FeedPlace), (item as FeedPlace).town].filter(Boolean).join(' · ')}
              </ThemedText>
              {fact ? (
                // The walking distance arrives once the location is known: it cross-fades in, row by row in place.
                <Swap id={fact}>
                  <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                    {fact}
                  </ThemedText>
                </Swap>
              ) : null}
              {tier ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                  <Icon name="deal" size="inline" color={brand.dealText} />
                  <Swap id={dealState ?? ''} style={{ flex: 1 }}>
                    <ThemedText variant="captionStrong" tone="dealText" numberOfLines={1}>
                      {[dealState, t('feed.deal', { count: tier.minGroupSize, perk: tier.perk })].filter(Boolean).join(' · ')}
                    </ThemedText>
                  </Swap>
                </View>
              ) : null}
            </View>
          </View>
          <PlanToggle id={item._id} kind={event ? undefined : 'place'} />
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {event ? eventMenu(event, inPlan, city?.name) : placeMenu(item as FeedPlace, inPlan, city?.name)}
    </Link>
  );
  // Swipe right: the + without aiming for it, on events and places alike.
  return (
    <TipSpot tip="swipe" symbol="hand.draw" when={!!swipeTip && !welcome && process.env.EXPO_OS !== 'web'}>
      <SwipeAction
        edge="start"
        icon={inPlan ? 'minus' : 'addToPlan'}
        label={t(inPlan ? 'plan.swipeOut' : 'plan.add')}
        onAction={() => {
          learn('swipe');
          addToPlan(item._id, event ? undefined : 'place');
        }}>
        {row}
      </SwipeAction>
    </TipSpot>
  );
}

/** Entdecken while it loads, in the shape of the page: context line, lead, a rail, the first rows of the timeline. */
export function FeedSkeleton() {
  return (
    <View style={{ gap: space.xl }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ gap: space.lg }}>
        <Skeleton width="55%" height={16} />
        <View style={cardSurface}>
          <View style={{ aspectRatio: leadCard.aspect, backgroundColor: colors.fill }} />
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Skeleton width="70%" height={24} />
            <Skeleton width="45%" height={16} />
          </View>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <Skeleton width="40%" height={24} />
        <View style={{ flexDirection: 'row', gap: space.md, overflow: 'hidden' }}>
          {[0, 1].map((i) => (
            <View key={i} style={{ ...cardSurface, width: railCard }}>
              <View style={{ aspectRatio: 1.6, backgroundColor: colors.fill }} />
              <View style={{ padding: space.md, gap: space.sm }}>
                <Skeleton width="80%" height={20} />
                <Skeleton width="55%" height={16} />
              </View>
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }}>
            <Skeleton width={timelineRow.time} height={20} />
            <Skeleton width={timelineRow.thumb} height={timelineRow.thumb} />
            <View style={{ flex: 1, gap: space.sm }}>
              <Skeleton width="75%" height={20} />
              <Skeleton width="45%" height={16} />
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
      <View style={{ aspectRatio: 2, backgroundColor: colors.fill }} />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <Skeleton width="70%" height={24} />
        <Skeleton width="45%" height={16} />
      </View>
    </View>
  );
}
