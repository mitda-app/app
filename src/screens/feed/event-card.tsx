import type { FunctionReturnType } from 'convex/server';
import { Link } from 'expo-router';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Badge } from '@/components/badge';
import { Icon } from '@/components/icon';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { formatPrice, formatShort } from '@/utils/format';
import { openInMaps, shareLink } from '@/utils/share';

export type FeedItem = FunctionReturnType<typeof api.feed.list>[number];

const card = { borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg, gap: space.xs, backgroundColor: colors.surface } as const;

/**
 * Feed card. iOS: long-press peeks the detail (Link.Preview) with quick actions (Link.Menu).
 * With `selection` (compose mode) a tap toggles the card instead of opening it.
 */
export function EventCard({ item, selection }: { item: FeedItem; selection?: { selected: boolean; onToggle: () => void } }) {
  const brand = useBrand();
  const meta = [formatShort(item.startsAt), item.place?.name].filter(Boolean).join(' · ');
  const price = formatPrice(item);
  const path = `/e/${item._id}`;

  const body = (
    <>
      <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
        {meta}
      </ThemedText>
      <ThemedText variant="headline">{item.title}</ThemedText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xs }}>
        {price != null ? <Badge label={price} /> : null}
        {item.ageMin != null ? <Badge label={t('feed.age', { age: item.ageMin })} /> : null}
        {item.isSample ? <Badge label={t('feed.sample')} muted /> : null}
      </View>
      {item.deal?.firstTier ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.sm }}>
          <Icon name="deal" size="inline" color={brand.accent} />
          <ThemedText variant="label" tone="accent" style={{ flex: 1 }}>
            {t('feed.deal', { count: item.deal.firstTier.minGroupSize, perk: item.deal.firstTier.perk })}
          </ThemedText>
        </View>
      ) : null}
    </>
  );

  if (selection) {
    return (
      <Touchable
        onPress={selection.onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selection.selected }}
        style={[card, { flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
        <View style={{ flex: 1, gap: space.xs }}>{body}</View>
        <Icon name={selection.selected ? 'checked' : 'unchecked'} color={selection.selected ? brand.accent : colors.tertiaryLabel} />
      </Touchable>
    );
  }

  return (
    <Link href={{ pathname: '/e/[id]', params: { id: item._id } }} asChild>
      <Link.Trigger>
        <Touchable style={card}>{body}</Touchable>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(path, item.title)} />
        {item.place ? (
          <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => openInMaps(`${item.place!.name}, Chemnitz`)} />
        ) : null}
      </Link.Menu>
    </Link>
  );
}

/** Same shape as EventCard, so loading → content doesn't jump. */
export function EventCardSkeleton() {
  return (
    <View style={card}>
      <Skeleton width="45%" height={14} />
      <Skeleton width="75%" height={20} />
      <Skeleton width={80} height={20} />
    </View>
  );
}
