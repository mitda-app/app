import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { DayStrip } from '@/components/day-strip';
import { IconButton } from '@/components/icon-button';
import { Floating } from '@/components/screen-title';
import { colors, radius, space, useBrand } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';

import { dayOptions, filterLabels, pickRange, useFilters, useWhen } from './filters';

/**
 * The one control row of Entdecken and the map, pinned under the title (one store, so both show the same day and the
 * same filters): the filter button, the days, and the tab's own control at the end (`trailing`, the map's locate
 * button). Each is a `Floating` capsule (Liquid Glass on iOS). With a filter set the button sits on a disc in the
 * selected colour (owner, 2026-11-26: the one coloured control on the bar, so an active filter is never overlooked).
 */
export function DayBar({ trailing }: { trailing?: ReactNode }) {
  const { range, now } = useWhen();
  const labels = filterLabels(useFilters(), useCity());
  const brand = useBrand();
  const router = useRouter();
  const on = labels.length > 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Floating>
        <IconButton
          variant={on ? 'fill' : 'plain'}
          icon="filter"
          iconSize="body"
          background={brand.selected}
          color={on ? brand.onSelected : colors.label}
          label={on ? t('filter.openCount', { count: labels.length }) : t('filter.open')}
          onPress={() => router.push('/filter' as Href)}
        />
      </Floating>
      <Floating style={{ flex: 1, padding: space.xxs }}>
        {/* The days scroll right up to the capsule's round ends, so they clip to that shape (inside the glass, never on it). */}
        <View
          style={{
            borderRadius: radius.full,
            borderCurve: 'continuous',
            overflow: 'hidden',
          }}>
          <DayStrip options={dayOptions(now)} value={range} onChange={pickRange} label={t('feed.rangeLabel')} />
        </View>
      </Floating>
      {trailing ? <Floating>{trailing}</Floating> : null}
    </View>
  );
}
