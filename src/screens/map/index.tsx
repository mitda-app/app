import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { dealFor } from '@convex/lib/age';
import { EventMap } from '@/components/event-map';
import { MapControl } from '@/components/map-chrome';
import { Button } from '@/components/button';
import { Appear, Swap } from '@/components/motion';
import { LocateButton, NearHint } from '@/components/near';
import { useOffline } from '@/components/screen-state';
import { Floating, TitledScreen } from '@/components/screen-title';
import { radius, space } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';
import { t } from '@/i18n';
import { DayBar } from '@/screens/feed/day-bar';
import { filterLabels, pickRange, placeCentre, placeIn } from '@/screens/feed/filters';
import { useFeed } from '@/screens/feed/use-feed';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNear } from '@/hooks/use-near';
import { useTabFocused, useTabUse } from '@/hooks/use-tab-focused';
import { trackUse } from '@/utils/funnel';
import { pinsOf } from '@/utils/map-pins';
import type { LatLng } from '@/utils/near';

const inRow = process.env.EXPO_OS === 'ios';

/**
 * Every place with events on the chosen day, one pin each; with "Orte" picked in the filters, the places themselves.
 * Day and filters are Entdecken's (one store, one query), so both tabs always show the same selection.
 * Tapping a pin opens the place (its events are listed there).
 * `?focus=<placeId>&lat&lng&name&radius` ("Auf Karte zeigen" on an event or place): the camera flies there and that pin
 * is highlighted; it is added (with its area, for a big site) if the day's pins don't have it.
 */
export function MapScreen() {
  const { range, filters, events, places, loading } = useFeed();
  const { age } = useAge();
  // Another region (Account) is another map: it opens on that region's centre.
  const region = useCity();
  const { slug } = region;
  const found = useMemo(
    () =>
      // A deal pin only if this viewer gets the deal or its alcohol-free variant (docs/tech/AGE.md).
      filters.kind === 'places'
        ? // A backend from before places carried their spot sends none: no pin rather than one at nowhere.
          pinsOf(
            (places ?? [])
              .filter((p) => typeof p.lat === 'number')
              .map((p) => ({
                place: p,
                deal: p.deal && dealFor(p.deal, age),
                categories: p.categories,
              })),
          )
        : pinsOf(
            (events ?? []).map((i) => ({
              place: i.place,
              deal: i.deal && dealFor(i.deal, age),
              categories: i.categories,
            })),
          ),
    [filters.kind, events, places, age],
  );
  const router = useRouter();
  const tabFocused = useTabFocused();
  useTabUse('tabMap');
  const { pos: me, from } = useNear();
  const [centre, setCentre] = useState<LatLng>();
  // Another place picked (the pin on the bar): the camera flies there, like the locate button (set during render, as below).
  const place = placeIn(filters, slug);
  const placeKey = JSON.stringify([slug, place]);
  const [placed, setPlaced] = useState(placeKey);
  if (placed !== placeKey && region.city) {
    setPlaced(placeKey);
    const at = placeCentre(place, region.city, from);
    if (at) setCentre(at);
  }
  const filtered = filterLabels(filters).length > 0 || !!place;
  const target = useLocalSearchParams<{ focus?: string; lat?: string; lng?: string; name?: string; radius?: string }>();
  const spot = useMemo(
    () =>
      target.focus && target.lat && target.lng
        ? { id: target.focus, name: target.name ?? '', lat: Number(target.lat), lng: Number(target.lng), radiusM: Number(target.radius) || undefined }
        : undefined,
    [target.focus, target.lat, target.lng, target.name, target.radius],
  );
  // A new focus flies the camera there, like the locate button (set during render, as in useStaggeredPins).
  const [flown, setFlown] = useState<typeof spot>();
  if (flown !== spot) {
    setFlown(spot);
    if (spot) setCentre({ lat: spot.lat, lng: spot.lng });
  }
  const emptyText = filtered ? t('feed.emptyFiltered') : range === 'tonight' ? t('map.emptyTonight') : range === 'weekend' ? t('map.empty') : t('map.emptyOther');
  // Another day or filter: the last pins (and the hint that said there were none) stay until the next ones are there, so
  // the map never blinks empty in between. Native pins can't fade, so this is the map's fade-through.
  const fresh = useMemo(() => ({ pins: found, empty: emptyText }), [found, emptyText]);
  const kept = useKept(loading ? undefined : fresh);
  const { pins: dayPins, empty } = kept ?? fresh;
  const pins = useMemo(
    () => (!spot || dayPins.some((p) => p.id === spot.id) ? dayPins : [...dayPins, { ...spot, count: 0, deal: false, categories: [] }]),
    [dayPins, spot],
  );

  // No connection on the first load: no pins and no word would leave a blank map that looks fine.
  const { offline, retry } = useOffline(loading);
  const hint = offline
    ? { text: t('feed.errorTitle'), action: { label: t('common.retry'), onPress: retry } }
    : kept && dayPins.length === 0
      ? { text: empty, action: range === 'tonight' && !filtered ? { label: t('map.toWeekend'), onPress: () => pickRange('weekend') } : undefined }
      : null;

  // Asks for the location on its first tap, never before (docs/tech/ARCHITECTURE.md "Location").
  const locate = <LocateButton onLocated={(pos) => setCentre({ ...pos })} />;

  return (
    // No title (owner, 2026-11-27: the tab bar already says "Karte", and the map keeps the room): Entdecken's control
    // row, pinned, and a hint under it when there is one. The locate button: at the row's end in its glass on iOS; on
    // Android and web a raised button over the map, bottom right (as in Google Maps), so the row keeps its room for the days.
    <TitledScreen
      below={
        <>
          <DayBar trailing={inRow ? locate : undefined} />
          <NearHint floating />
          {/* Comes and goes with the day, the filters and the connection: it fades, and its words cross-fade. One line
              and its next step: offline a retry (rule 12), tonight's empty map the weekend. */}
          {hint ? (
            <Appear>
              <Floating
                style={{
                  alignSelf: 'center',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.sm,
                  borderRadius: radius.xl,
                  paddingStart: space.md,
                  paddingEnd: hint.action ? space.xs : space.md,
                  paddingVertical: hint.action ? 0 : space.sm,
                }}>
                <Swap id={hint.text} style={{ flexShrink: 1 }}>
                  <ThemedText variant="subhead" accessibilityLiveRegion="polite">
                    {hint.text}
                  </ThemedText>
                </Swap>
                {hint.action ? <Button variant="plain" label={hint.action.label} onPress={hint.action.onPress} /> : null}
              </Floating>
            </Appear>
          ) : null}
        </>
      }>
      {/* The map fills the screen under the title; its own controls start below it. */}
      {(inset) => (
        <EventMap
          key={slug}
          style={{ flex: 1 }}
          topInset={inset.top}
          controls={inRow ? undefined : <MapControl>{locate}</MapControl>}
          pins={pins}
          play={tabFocused}
          me={me}
          centre={centre}
          focus={spot?.id}
          onPinPress={(id) => {
            trackUse('mapPin', slug);
            router.push({ pathname: '/p/[id]', params: { id } });
          }}
        />
      )}
    </TitledScreen>
  );
}
