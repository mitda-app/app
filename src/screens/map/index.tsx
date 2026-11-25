import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { EventMap } from '@/components/event-map';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import { pinsOf } from '@/utils/map-pins';

type Range = 'tonight' | 'weekend';
const RANGES = [
  { value: 'tonight', label: t('feed.tonight') },
  { value: 'weekend', label: t('feed.weekend') },
] as const;

/** Every place with events in the range, one pin each. Tapping a pin opens the place (its events are listed there). */
export function MapScreen() {
  const [range, setRange] = useState<Range>('tonight');
  const [now, setNow] = useState(() => Date.now());
  const items = useQuery(api.feed.list, { citySlug: 'chemnitz', range, now });
  const pins = useMemo(() => pinsOf(items ?? []), [items]);
  const router = useRouter();
  // iOS header is transparent glass: the map runs under it, the controls start below it.
  const header = useHeaderHeight();
  const headerHeight = process.env.EXPO_OS === 'ios' ? header : 0;

  return (
    <ThemedView style={{ flex: 1 }}>
      <EventMap
        style={StyleSheet.absoluteFill}
        pins={pins}
        onPinPress={(id) => router.push({ pathname: '/p/[id]', params: { id } })}
      />
      <ThemedView style={{ marginTop: headerHeight, padding: space.lg, paddingTop: space.sm, gap: space.sm }}>
        <View style={{ maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center', gap: space.sm }}>
          <Segmented
            options={RANGES}
            value={range}
            onChange={(r) => {
              setRange(r);
              setNow(Date.now());
            }}
          />
          {items !== undefined && pins.length === 0 ? (
            <ThemedText variant="subhead" tone="secondaryLabel" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
              {range === 'tonight' ? t('map.emptyTonight') : t('map.empty')}
            </ThemedText>
          ) : null}
        </View>
      </ThemedView>
    </ThemedView>
  );
}
