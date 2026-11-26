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
import { Icon } from '@/components/icon';
import { DealSticker, KindPill, Media, type Credit, type Kind } from '@/components/media';
import { Skeleton } from '@/components/skeleton';
import { CrewSignal } from '@/screens/crew';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, icons, iconSize, leadCard, parallax, pop, radius, railCard, space, spring, timelineRow, touchTarget, unfitOpacity, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { formatDay, formatPrice, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { togglePlan, usePlanTray } from '@/utils/plan-tray';
import { openInMaps, shareLink } from '@/utils/share';

export type FeedItem = FunctionReturnType<typeof api.feed.list>[number];
export type FeedPlace = FunctionReturnType<typeof api.feed.places>[number];
export type Teaser = { firstTier: { minGroupSize: number; perk: string } | null } | null;

/** The teaser this viewer gets (docs/tech/AGE.md): the deal, its alcohol-free variant when too young, or none. */
export const teaserFor = (deal: FeedItem['deal'], age: number | undefined): Teaser => (deal ? (dealFor(deal, age)?.deal ?? null) : null);

/** "Regen erwartet" / "Perfektes Wetter" on outdoor cards (docs/tech/WEATHER.md). */
const weatherLabel = (w: FeedItem['weather']) => (w === 'rain' ? t('feed.weatherRain') : w === 'sun' ? t('feed.weatherSun') : w === 'cold' ? t('feed.weatherCold') : null);

/** Why something is recommended, in words (docs/tech/RANKING.md). The crew has its own line (CrewSignal). */
export const reasonText = (reason: Reason | undefined) =>
  !reason
    ? undefined
    : reason.kind === 'tier'
      ? t('feed.reason.tier')
      : reason.kind === 'hype'
        ? t(`proof.${reason.level}`)
        : t('feed.reason.interest', { category: t(`category.${reason.category as keyof Strings['category']}`, { defaultValue: reason.category }) });

/** The card's social-proof label (docs/tech/HYPE.md). It takes the reason's line when there is no reason: one line, one label. */
const proofText = (proof: FeedItem['proof']) => (proof ? t(`proof.${proof}`) : undefined);

/** Toggles the event in the plan tray; one haptic, the icon swap is the visual. */
export function addToPlan(id: string) {
  const result = togglePlan(id);
  if (result === 'full') haptic.error();
  else haptic.select();
  return result;
}

const ios = process.env.EXPO_OS === 'ios';
const eventHref = (id: string) => ({ pathname: '/e/[id]', params: { id } }) as const;
const placeHref = (id: string) => ({ pathname: '/p/[id]', params: { id } }) as const;

/** "Bar · Club · €€" */
const placeMeta = (item: FeedPlace) =>
  [...item.categories.map((c) => t(`category.${c as keyof Strings['category']}`, { defaultValue: c })), '€'.repeat(item.priceLevel)].filter(Boolean).join(' · ');

/** What a screen reader hears for an event outside the viewer's age: the grey alone says nothing. */
const unfitLabel = (item: FeedItem) => [item.title, formatDay(item.startsAt), formatTime(item.startsAt), item.place?.name, t('feed.ageNoFit')].filter(Boolean).join(', ');

/** The long-press menu of an event (iOS). A function, not a component: `Link` looks for `Link.Menu` among its own children. */
const eventMenu = (item: FeedItem, inPlan: boolean) => (
  <Link.Menu>
    <Link.MenuAction title={inPlan ? t('plan.remove') : t('plan.add')} icon={inPlan ? 'minus.circle' : 'plus.circle'} onPress={() => addToPlan(item._id)} />
    <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(`/e/${item._id}`, item.title)} />
    {item.place ? <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => openInMaps(`${item.place!.name}, Chemnitz`)} /> : null}
  </Link.Menu>
);
const placeMenu = (item: FeedPlace) => (
  <Link.Menu>
    <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(`/p/${item._id}`, item.name)} />
    <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => openInMaps(`${item.name}, Chemnitz`)} />
  </Link.Menu>
);

/**
 * The + of an event: puts it into the plan tray or takes it out. The icon swap is the state; on a press it also
 * moves once (MOTION.md "Symbol effects"): iOS bounces the SF Symbol, Android and web scale it from `pop.from` to 1
 * with `spring.expressiveFast`. Purpose: feedback. Reduce Motion: only the swap. The haptic is `addToPlan`'s.
 */
export function PlanToggle({ id }: { id: string }) {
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
        if (addToPlan(id) === 'full') return;
        if (ios) setPressed(true);
        else scale.set(withSequence(withTiming(pop.from, { duration: 0 }), withSpring(1, spring.expressiveFast)));
      }}
      style={{ width: control.md, height: control.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full }}>
      <Animated.View style={popped}>
        {/* SymbolView directly, from the same `icons` map: `Icon` has no symbol effect. */}
        <SymbolView
          name={icons[inPlan ? 'inPlan' : 'addToPlan']}
          size={iconSize.hero}
          tintColor={(inPlan ? brand.accent : colors.secondaryLabel) as string}
          animationSpec={pressed && !reduce ? { effect: { type: 'bounce' } } : undefined}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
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
            <ThemedText variant="captionStrong" tone="secondaryLabel">
              {reason}
            </ThemedText>
          ) : null}
          <ThemedText variant="title">{title}</ThemedText>
          {meta}
          {tier ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="deal" size="inline" color={brand.dealText} />
              <ThemedText variant="label" tone="dealText" style={{ flex: 1 }}>
                {t('feed.deal', { count: tier.minGroupSize, perk: tier.perk })}
              </ThemedText>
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
  const price = formatPrice(item);
  const fits = fitsAge(item, age);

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
            signal={signal}
            reason={reason ?? proofText(item.proof)}
            meta={
              // The time is the one thing in the display font: it is what people scan for.
              <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ fontVariant: ['tabular-nums'] }}>
                  {formatTime(item.startsAt)}
                </ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
                  {[formatDay(item.startsAt), item.place?.name].filter(Boolean).join(' · ')}
                </ThemedText>
              </View>
            }
            facts={
              price != null || item.ageMin != null || item.ageMax != null || item.isSample || item.weather || item.solo ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                  {price != null ? <Badge label={price} /> : null}
                  {item.ageMin != null ? <Badge label={t('feed.age', { age: item.ageMin })} /> : null}
                  {item.ageMax != null ? <Badge label={t('feed.ageMax', { age: item.ageMax })} /> : null}
                  {item.solo ? <Badge label={t('feed.solo')} /> : null}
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
      {eventMenu(item, inPlan)}
    </Link>
  );
}

/** Place card: same frame, no time. Places can't go into a plan (a plan is a vote on events), so it just opens. */
export function PlaceCard({ item, age, signal, reason }: { item: FeedPlace; age: number | undefined; signal?: string[]; reason?: string }) {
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
            signal={signal}
            reason={reason ?? proofText(item.proof)}
            meta={
              <ThemedText variant="subhead" tone="secondaryLabel">
                {placeMeta(item)}
              </ThemedText>
            }
            facts={
              item.weather || item.solo ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                  {item.solo ? <Badge label={t('feed.solo')} /> : null}
                  {item.weather ? <Badge label={weatherLabel(item.weather)!} /> : null}
                </View>
              ) : null
            }
            trailing={
              <View style={{ width: touchTarget, alignItems: 'center' }}>
                <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
              </View>
            }
          />
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {placeMenu(item)}
    </Link>
  );
}

/**
 * The poster card, one of the feed's two shapes (the other is `FeedRow`): picture, why, title, when and where.
 * Sits in a `Rail` (`railCard` wide, as tall as its neighbours when wrapped in a `StaggerIn`). An event or a place.
 * iOS: the picture zooms into the detail page; long-press peeks it. Outside the viewer's age it is greyed.
 */
export function PickCard({ item, age, reason: why, signal }: { item: FeedItem | FeedPlace; age: number | undefined; reason?: string; signal?: string[] }) {
  const event = 'startsAt' in item ? item : null;
  const inPlan = usePlanTray().includes(item._id);
  const fits = !event || fitsAge(event, age);
  const dim = fits ? undefined : { opacity: unfitOpacity };
  const tier = teaserFor(item.deal, age)?.firstTier;
  const reason = why ?? proofText(item.proof);
  return (
    <Link href={event ? eventHref(event._id) : placeHref(item._id)} asChild>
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
            {reason ? (
              <ThemedText variant="captionStrong" tone="secondaryLabel" numberOfLines={1}>
                {reason}
              </ThemedText>
            ) : null}
            <ThemedText variant="headline" numberOfLines={2}>
              {event ? event.title : (item as FeedPlace).name}
            </ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
              {event ? [`${formatDay(event.startsAt)} ${formatTime(event.startsAt)}`, event.place?.name].filter(Boolean).join(' · ') : placeMeta(item as FeedPlace)}
            </ThemedText>
            <CrewSignal names={signal} compact />
          </View>
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {event ? eventMenu(event, inPlan) : placeMenu(item as FeedPlace)}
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
export function LeadCard({ item, age, reason: why, signal, scrollY }: { item: FeedItem; age: number | undefined; reason?: string; signal?: string[]; scrollY: SharedValue<number> }) {
  const reduce = useReducedMotion();
  const still = reduce || (!item.noImage && !!item.image && !!item.credit);
  const inPlan = usePlanTray().includes(item._id);
  const fits = fitsAge(item, age);
  const dim = fits ? undefined : { opacity: unfitOpacity };
  const tier = teaserFor(item.deal, age)?.firstTier;
  const reason = why ?? proofText(item.proof);
  const height = useSharedValue(0);
  const drift = useAnimatedStyle(() => {
    if (still) return {};
    // The picture is drawn `scale` times too large; it may travel as far as that extra room, never further.
    const room = (height.get() * (parallax.scale - 1)) / 2;
    return { transform: [{ translateY: interpolate(scrollY.get() * parallax.factor, [-room, room], [-room, room], 'clamp') }, { scale: parallax.scale }] };
  });
  return (
    <Link href={eventHref(item._id)} asChild>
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
              {reason ? (
                <ThemedText variant="captionStrong" tone="secondaryLabel">
                  {reason}
                </ThemedText>
              ) : null}
              <ThemedText variant="title" numberOfLines={3}>
                {item.title}
              </ThemedText>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ fontVariant: ['tabular-nums'] }}>
                  {formatTime(item.startsAt)}
                </ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
                  {[formatDay(item.startsAt), item.place?.name].filter(Boolean).join(' · ')}
                </ThemedText>
              </View>
              <CrewSignal names={signal} compact />
            </View>
            <PlanToggle id={item._id} />
          </View>
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {eventMenu(item, inPlan)}
    </Link>
  );
}

/**
 * The feed's one row, the other of its two shapes: time in the display font, thumbnail, title, where, one line of facts
 * (price, deal) and the +. Every event of the day is one, whatever its ranking.
 * A place (with "Orte" picked) is the same row without a time and with a chevron instead of the +.
 * iOS: long-press peeks the detail with quick actions. Outside the viewer's age it is greyed and says why.
 */
export function FeedRow({ item, age }: { item: FeedItem | FeedPlace; age: number | undefined }) {
  const brand = useBrand();
  const event = 'startsAt' in item ? item : null;
  const inPlan = usePlanTray().includes(item._id);
  const fits = !event || fitsAge(event, age);
  const tier = teaserFor(item.deal, age)?.firstTier;
  const facts = event
    ? [
        // Greyed never goes without its reason (docs/tech/AGE.md).
        !fits && event.ageMin != null ? t('feed.age', { age: event.ageMin }) : null,
        !fits && event.ageMax != null ? t('feed.ageMax', { age: event.ageMax }) : null,
        formatPrice(event),
        event.isSample ? t('feed.sample') : null,
      ]
    : [item.isFree ? t('feed.free') : null];
  const fact = facts.filter(Boolean).join(' · ');
  return (
    <Link href={event ? eventHref(event._id) : placeHref(item._id)} asChild>
      <Link.Trigger>
        <Touchable
          row
          accessibilityLabel={event && !fits ? unfitLabel(event) : undefined}
          style={{ ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, paddingRight: event ? space.xs : space.md }}>
          <View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }, fits ? null : { opacity: unfitOpacity }]}>
            {event ? (
              // The time is what people scan for. A least width, so the thumbnails below each other line up.
              <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ minWidth: timelineRow.time, fontVariant: ['tabular-nums'] }}>
                {formatTime(event.startsAt)}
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
                {event ? event.place?.name : placeMeta(item as FeedPlace)}
              </ThemedText>
              {fact ? (
                <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                  {fact}
                </ThemedText>
              ) : null}
              {tier ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                  <Icon name="deal" size="inline" color={brand.dealText} />
                  <ThemedText variant="captionStrong" tone="dealText" numberOfLines={1} style={{ flex: 1 }}>
                    {t('feed.deal', { count: tier.minGroupSize, perk: tier.perk })}
                  </ThemedText>
                </View>
              ) : null}
            </View>
          </View>
          {event ? <PlanToggle id={event._id} /> : <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />}
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      {event ? eventMenu(event, inPlan) : placeMenu(item as FeedPlace)}
    </Link>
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
