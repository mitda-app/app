import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { EventMap } from '@/components/event-map';
import { MenuPill } from '@/components/menu-pill';
import { ScreenTitle, useTitleInset } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import { WHEN_SECTIONS, pickRange, useWhen, type Range } from '@/screens/feed/filters';
import { useAge } from '@/hooks/use-age';
import { useTabFocused } from '@/hooks/use-tab-focused';
import { pinsOf } from '@/utils/map-pins';

/** Every place with events in the range, one pin each. Tapping a pin opens the place (its events are listed there). */
export function MapScreen() {
  const { range, now } = useWhen();
  const items = useQuery(api.feed.list, { citySlug: 'chemnitz', range, now });
  const { age } = useAge();
  // A deal pin only if this viewer gets the deal or its alcohol-free variant (docs/tech/AGE.md).
  const pins = useMemo(() => pinsOf((items ?? []).map((i) => ({ place: i.place, deal: i.deal && dealFor(i.deal, age) }))), [items, age]);
  const router = useRouter();
  const tabFocused = useTabFocused();
  const paddingTop = useTitleInset(false);

  return (
    <ThemedView style={{ flex: 1 }}>
      {/* Same title as the other tabs; the "Wann" menu sits next to it so the map keeps the room. */}
      <ThemedView style={{ paddingTop, paddingHorizontal: space.lg, paddingBottom: space.md }}>
        <View style={{ maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center', gap: space.xs }}>
          <ScreenTitle
            accessory={
              <MenuPill
                label={t(`feed.range.${range}`)}
                active={range !== 'tonight'}
                sections={WHEN_SECTIONS}
                selected={[range]}
                onSelect={(v) => pickRange(v as Range)}
              />
            }>
            {t('map.hero')}
          </ScreenTitle>
          {items !== undefined && pins.length === 0 ? (
            <ThemedText variant="subhead" tone="secondaryLabel" accessibilityLiveRegion="polite">
              {range === 'tonight' ? t('map.emptyTonight') : range === 'weekend' ? t('map.empty') : t('map.emptyOther')}
            </ThemedText>
          ) : null}
        </View>
      </ThemedView>
      {/* Below the opaque title, not under it, so the map's top-right attribution sits just under the title. */}
      <EventMap style={{ flex: 1 }} pins={pins} play={tabFocused} onPinPress={(id) => router.push({ pathname: '/p/[id]', params: { id } })} />
    </ThemedView>
  );
}
