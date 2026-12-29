import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { DayStrip } from '@/components/day-strip';
import { IconButton } from '@/components/icon-button';
import { Appear, Swap } from '@/components/motion';
import { Floating } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space, useBrand } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';

import { dayOptions, filterLabels, pickRange, useFilters, useWhen, whereLabel } from './filters';

const ios = process.env.EXPO_OS === 'ios';

/**
 * The one control row of Entdecken and the map, pinned under the title (one store, so both show the same day and the
 * same filters): the filter button, the where button, and the tab's own control at the end (`trailing`, the map's locate
 * button). Each is a `Floating` capsule (Liquid Glass on iOS). With a filter set the button sits on a disc in the
 * selected colour (owner, 2026-11-26: the one coloured control on the bar, so an active filter is never overlooked).
 */
export function DayBar({ trailing }: { trailing?: ReactNode }) {
  const { range, now } = useWhen();
  const filters = useFilters();
  const labels = filterLabels(filters);
  const region = useCity();
  const where = whereLabel(filters, region);
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <BarButton
        icon="filter"
        on={labels.length > 0}
        label={labels.length ? t('filter.openCount', { count: labels.length }) : t('filter.open')}
        onPress={() => router.push('/filter' as Href)}
      />
      {/* Where, beside what: the same disc in the selected colour once one is picked. */}
      <BarButton icon="where" on={!!where} label={where ? t('filter.placeOpenSet', { place: where }) : t('filter.placeOpen')} onPress={() => router.push('/place' as Href)} />
      <BarDays>
        <DayStrip options={dayOptions(now, region.city?.timezone)} value={range} onChange={pickRange} label={t('feed.rangeLabel')} />
      </BarDays>
      {trailing ? <Floating>{trailing}</Floating> : null}
    </View>
  );
}

/**
 * A round button of the bar (`DayBar`, the Kino page's): a `Floating` capsule; with `on` it sits on a disc in the
 * selected colour (owner, 2026-11-26: the one coloured control on the bar, so an active filter is never overlooked).
 */
export function BarButton({ icon, on, label, onPress }: { icon: 'filter' | 'where'; on: boolean; label: string; onPress: () => void }) {
  const brand = useBrand();
  return (
    <Floating>
      <IconButton
        // Off iOS the buttons sit on the bar itself: as high as the days (hitSlop keeps the target), so the days get the room.
        size={ios ? 'md' : 'sm'}
        variant={on ? 'fill' : 'plain'}
        icon={icon}
        iconSize="body"
        background={brand.selected}
        color={on ? brand.onSelected : colors.label}
        label={label}
        onPress={onPress}
      />
    </Floating>
  );
}

/** The days of the bar: a `Floating` capsule that takes the rest of the row, around a `DayStrip`. */
export function BarDays({ children }: { children: ReactNode }) {
  return (
    // iOS: the days (36) plus this padding make the capsule as high as the round buttons (44).
    <Floating style={ios ? { flex: 1, padding: space.xs } : { flex: 1 }}>
      {/* iOS: the days scroll right up to the capsule's round ends, so they clip to that shape (inside the glass, never
          on it). Elsewhere there is no capsule, and the round clip would cut the end chips. */}
      <View style={ios ? { borderRadius: radius.full, borderCurve: 'continuous', overflow: 'hidden' } : undefined}>{children}</View>
    </Floating>
  );
}

/** What is filtered, in words, with Zurücksetzen: under the bar of Entdecken and of the Kino page, while anything is. */
export function FilterLine({ labels, onReset }: { labels: string[]; onReset: () => void }) {
  const text = labels.join(' · ');
  return (
    <Appear>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Swap id={text} style={{ flex: 1 }}>
          <ThemedText variant="label" numberOfLines={2}>
            {text}
          </ThemedText>
        </Swap>
        {/* Off iOS the label, not the button's padding, ends at the content edge. */}
        <Button variant="plain" label={t('filter.reset')} onPress={onReset} style={ios ? undefined : { marginEnd: -space.xl }} />
      </View>
    </Appear>
  );
}
