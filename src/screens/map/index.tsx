import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { DayStrip } from '@/components/day-strip';
import { EventMap } from '@/components/event-map';
import { TitledScreen } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { t } from '@/i18n';
import { dayOptions, pickRange, useWhen } from '@/screens/feed/filters';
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

  return (
    // Same title and the same day strip as Entdecken (one store), pinned in the bar so the map keeps the room.
    <TitledScreen
      title={t('map.hero')}
      below={
        <>
          <DayStrip options={dayOptions(now)} value={range} onChange={pickRange} label={t('feed.rangeLabel')} />
          {items !== undefined && pins.length === 0 ? (
            <ThemedText variant="subhead" tone="secondaryLabel" accessibilityLiveRegion="polite">
              {range === 'tonight' ? t('map.emptyTonight') : range === 'weekend' ? t('map.empty') : t('map.emptyOther')}
            </ThemedText>
          ) : null}
        </>
      }>
      {/* The map fills the screen under the title; its own controls start below it. */}
      {(inset) => (
        <EventMap style={{ flex: 1 }} topInset={inset.top} pins={pins} play={tabFocused} onPinPress={(id) => router.push({ pathname: '/p/[id]', params: { id } })} />
      )}
    </TitledScreen>
  );
}
