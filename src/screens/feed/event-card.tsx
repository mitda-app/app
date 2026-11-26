import type { FunctionReturnType } from 'convex/server';
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor, fitsAge } from '@convex/lib/age';
import { Badge } from '@/components/badge';
import { Icon } from '@/components/icon';
import { DealSticker, KindPill, Media, type Credit, type Kind } from '@/components/media';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget, unfitOpacity, useBrand } from '@/constants/theme';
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
const teaserFor = (deal: FeedItem['deal'], age: number | undefined): Teaser => (deal ? (dealFor(deal, age)?.deal ?? null) : null);

export const card = { borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.surface } as const;

/** "Regen erwartet" / "Perfektes Wetter" on outdoor cards (docs/tech/WEATHER.md). */
const weatherLabel = (w: FeedItem['weather']) => (w === 'rain' ? t('feed.weatherRain') : w === 'sun' ? t('feed.weatherSun') : w === 'cold' ? t('feed.weatherCold') : null);

/** Toggles the event in the plan tray; one haptic, the icon swap is the visual. */
export function addToPlan(id: string) {
  const result = togglePlan(id);
  if (result === 'full') haptic.error();
  else haptic.select();
  return result;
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
  trailing,
  dimmed,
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
  trailing: ReactNode;
  /** Outside the viewer's age: picture and text are greyed, the + isn't. Not on the Touchable: its press feedback owns opacity on web. */
  dimmed?: boolean;
}) {
  const brand = useBrand();
  const tier = deal?.firstTier;
  return (
    <>
      {noImage ? null : (
        <View style={dimmed ? { opacity: unfitOpacity } : undefined}>
          <Media image={image} credit={credit} kind={kind} seed={id} categories={categories}>
            <KindPill kind={kind} onMedia />
            {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
          </Media>
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, paddingRight: space.sm }}>
        <View style={{ flex: 1, gap: space.xs, opacity: dimmed ? unfitOpacity : 1 }}>
          {noImage ? <KindPill kind={kind} /> : null}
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
export function EventCard({ item, age }: { item: FeedItem; age: number | undefined }) {
  const brand = useBrand();
  const inPlan = usePlanTray().includes(item._id);
  const price = formatPrice(item);
  const path = `/e/${item._id}`;
  const fits = fitsAge(item, age);

  return (
    <Link href={{ pathname: '/e/[id]', params: { id: item._id } }} asChild>
      <Link.Trigger>
        <Touchable
          style={card}
          accessibilityLabel={
            fits ? undefined : [item.title, formatDay(item.startsAt), formatTime(item.startsAt), item.place?.name, t('feed.ageNoFit')].filter(Boolean).join(', ')
          }>
          <CardFrame
            dimmed={!fits}
            kind="event"
            id={item._id}
            title={item.title}
            image={item.image}
            credit={item.credit}
            noImage={item.noImage}
            categories={item.categories}
            deal={teaserFor(item.deal, age)}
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
              price != null || item.ageMin != null || item.ageMax != null || item.isSample || item.weather ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                  {price != null ? <Badge label={price} /> : null}
                  {item.ageMin != null ? <Badge label={t('feed.age', { age: item.ageMin })} /> : null}
                  {item.ageMax != null ? <Badge label={t('feed.ageMax', { age: item.ageMax })} /> : null}
                  {item.weather ? <Badge label={weatherLabel(item.weather)!} /> : null}
                  {item.isSample ? <Badge label={t('feed.sample')} muted /> : null}
                </View>
              ) : null
            }
            trailing={
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={t('plan.add')}
                accessibilityState={{ checked: inPlan }}
                onPress={(e) => {
                  // The card is a link (an <a> on web): the + must not also open the event.
                  e.preventDefault?.();
                  e.stopPropagation?.();
                  addToPlan(item._id);
                }}
                style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={inPlan ? 'inPlan' : 'addToPlan'} size="hero" color={inPlan ? brand.accent : colors.secondaryLabel} />
              </Pressable>
            }
          />
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        <Link.MenuAction
          title={inPlan ? t('plan.remove') : t('plan.add')}
          icon={inPlan ? 'minus.circle' : 'plus.circle'}
          onPress={() => addToPlan(item._id)}
        />
        <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(path, item.title)} />
        {item.place ? (
          <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => openInMaps(`${item.place!.name}, Chemnitz`)} />
        ) : null}
      </Link.Menu>
    </Link>
  );
}

/** Place card: same frame, no time. Places can't go into a plan (a plan is a vote on events), so it just opens. */
export function PlaceCard({ item, age }: { item: FeedPlace; age: number | undefined }) {
  const meta = [
    ...item.categories.map((c) => t(`category.${c as keyof Strings['category']}`, { defaultValue: c })),
    '€'.repeat(item.priceLevel),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Link href={{ pathname: '/p/[id]', params: { id: item._id } }} asChild>
      <Link.Trigger>
        <Touchable style={card}>
          <CardFrame
            kind="place"
            id={item._id}
            title={item.name}
            image={item.image}
            credit={item.credit}
            noImage={item.noImage}
            categories={item.categories}
            deal={teaserFor(item.deal, age)}
            meta={
              <ThemedText variant="subhead" tone="secondaryLabel">
                {meta}
              </ThemedText>
            }
            facts={
              item.weather ? (
                <View style={{ flexDirection: 'row', marginTop: space.xxs }}>
                  <Badge label={weatherLabel(item.weather)!} />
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
      <Link.Menu>
        <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(`/p/${item._id}`, item.name)} />
        <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => openInMaps(`${item.name}, Chemnitz`)} />
      </Link.Menu>
    </Link>
  );
}

/** Same shape as a card, so loading → content doesn't jump. */
export function EventCardSkeleton() {
  return (
    <View style={card}>
      <View style={{ aspectRatio: 2, backgroundColor: colors.fill }} />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <Skeleton width="70%" height={24} />
        <Skeleton width="45%" height={16} />
      </View>
    </View>
  );
}
