import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { DayStrip } from '@/components/day-strip';
import { IconButton } from '@/components/icon-button';
import { Floating } from '@/components/screen-title';
import { colors, radius, space, useBrand } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';

import { dayOptions, filterLabels, pickRange, placeLabel, useFilters, useWhen } from './filters';

const ios = process.env.EXPO_OS === 'ios';

/**
 * The one control row of Entdecken and the map, pinned under the title (one store, so both show the same day and the
 * same filters): the filter button, the place button, and the tab's own control at the end (`trailing`, the map's locate
 * button). Each is a `Floating` capsule (Liquid Glass on iOS). With a filter set the button sits on a disc in the
 * selected colour (owner, 2026-11-26: the one coloured control on the bar, so an active filter is never overlooked).
 */
export function DayBar({ trailing }: { trailing?: ReactNode }) {
  const { range, now } = useWhen();
  const filters = useFilters();
  const labels = filterLabels(filters);
  const region = useCity();
  const place = placeLabel(filters, region);
  const brand = useBrand();
  const router = useRouter();
  const on = labels.length > 0;
  // Off iOS the buttons sit on the bar itself: as high as the days (hitSlop keeps the target), so the days get the room.
  const size = ios ? 'md' : 'sm';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Floating>
        <IconButton
          size={size}
          variant={on ? 'fill' : 'plain'}
          icon="filter"
          iconSize="body"
          background={brand.selected}
          color={on ? brand.onSelected : colors.label}
          label={on ? t('filter.openCount', { count: labels.length }) : t('filter.open')}
          onPress={() => router.push('/filter' as Href)}
        />
      </Floating>
      {/* Where, beside what: the same disc in the selected colour once a place is picked. */}
      <Floating>
        <IconButton
          size={size}
          variant={place ? 'fill' : 'plain'}
          icon="where"
          iconSize="body"
          background={brand.selected}
          color={place ? brand.onSelected : colors.label}
          label={place ? t('filter.placeOpenSet', { place }) : t('filter.placeOpen')}
          onPress={() => router.push('/place' as Href)}
        />
      </Floating>
      {/* iOS: the days (36) plus this padding make the capsule as high as the round buttons (44). */}
      <Floating style={ios ? { flex: 1, padding: space.xs } : { flex: 1 }}>
        {/* iOS: the days scroll right up to the capsule's round ends, so they clip to that shape (inside the glass, never
            on it). Elsewhere there is no capsule, and the round clip would cut the end chips. */}
        <View style={ios ? { borderRadius: radius.full, borderCurve: 'continuous', overflow: 'hidden' } : undefined}>
          <DayStrip options={dayOptions(now, region.city?.timezone)} value={range} onChange={pickRange} label={t('feed.rangeLabel')} />
        </View>
      </Floating>
      {trailing ? <Floating>{trailing}</Floating> : null}
    </View>
  );
}
