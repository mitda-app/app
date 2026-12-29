import { View } from 'react-native';

import { fitsAge } from '@convex/lib/age';
import { ListRow } from '@/components/form';
import { StubTile } from '@/components/stub-tile';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, unfitOpacity } from '@/constants/theme';
import { t } from '@/i18n';
import { alsoLine, formatDay, formatDayOfMonth, formatPrice, formatRun, formatShort, formatTime } from '@/utils/format';

type PlaceEvent = { title: string; startsAt: number; categories: readonly string[]; also?: readonly number[] } & Parameters<typeof fitsAge>[0] & Parameters<typeof formatPrice>[0] & Parameters<typeof formatRun>[0];

/**
 * An event as a row under its Place (the Place's page, its preview on the map): the date as a tile in its category's
 * colour, the time, the price. Outside the viewer's age: greyed, with the badge saying why (docs/tech/AGE.md).
 */
export function PlaceEventRow({ event: e, age, onPress }: { event: PlaceEvent; age: number | undefined; onPress: () => void }) {
  const fits = fitsAge(e, age);
  const price = formatPrice(e);
  // Simply on (over several days): "bis So" instead of a time, as on the cards.
  const run = formatRun(e);
  return (
    <View style={fits ? undefined : { opacity: unfitOpacity }}>
      <ListRow
        accessibilityRole="link"
        accessibilityLabel={fits ? undefined : [e.title, run ?? formatShort(e.startsAt), t('feed.ageNoFit')].join(', ')}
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
        onPress={onPress}
      />
    </View>
  );
}
