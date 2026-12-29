import { useQuery } from 'convex/react';
import { useIsFocused, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { EventMap } from '@/components/event-map';
import { MapControl } from '@/components/map-chrome';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { LocateButton, NearHint } from '@/components/near';
import { useOffline } from '@/components/screen-state';
import { Floating, TitledScreen } from '@/components/screen-title';
import { colors, loading as waits, mapCard, MaxContentWidth, radius, shadow, space, tabBarInset } from '@/constants/theme';
import { Sheen } from '@/components/sheen';
import { ThemedText } from '@/components/themed-text';
import { t } from '@/i18n';
import { DayBar } from '@/screens/feed/day-bar';
import { scopeOf, whereCentre, whereIn } from '@/screens/feed/filters';
import { useFeed } from '@/screens/feed/use-feed';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNear } from '@/hooks/use-near';
import { useTabFocused, useTabUse } from '@/hooks/use-tab-focused';
import { useFlag } from '@/utils/flags';
import { trackUse } from '@/utils/funnel';
import { openGiveaway, type EventGiveaway } from '@/utils/giveaway';
import { pinsOf, withDeals, withQuiet } from '@/utils/map-pins';
import type { LatLng } from '@/utils/near';
import { useServerAnswer } from '@/utils/server-reach';

import { PlacePreview } from './preview';
import { getSelection, selectPin, useSelection } from './selection';

const inRow = process.env.EXPO_OS === 'ios';
const web = process.env.EXPO_OS === 'web';

const pinGiveaway = (i: { _id: string; giveaway?: EventGiveaway | null }, now: number) => {
  const g = openGiveaway(i.giveaway, now);
  return g && { ...g, eventId: i._id };
};

/**
 * Every Place of the region, one pin each (convex/map.ts `places`, one light read). A Place with events on the chosen
 * day keeps the full pin in its category's colour, and so does one with a deal for the viewer that day (with "Orte"
 * picked in the filters: the Places that match); every
 * other one is a small quiet dot, dimmed while it is closed (today only: "closed now" says nothing about Saturday).
 * Day and filters are Entdecken's (one store, one query), so both tabs always show the same selection; the town or
 * distance picked there narrows the quiet Places too.
 * A tap on a pin stays on the map: the Place's preview rises (`PlacePreview`): a sheet route on iOS and Android
 * (/map-place, the map live above it), a card over the map on the web. A tap on the map closes it.
 * `?focus=<placeId>&lat&lng&name&radius` ("Auf Karte zeigen" on an event or place): the camera flies there and that pin
 * is highlighted; it is added (with its area, for a big site) if the pins don't have it.
 */
export function MapScreen() {
  const { range, now, filters, events, places, loading } = useFeed(!useIsFocused());
  const { age } = useAge();
  // Another region (Account) is another map: it opens on that region's centre.
  const region = useCity();
  const { slug } = region;
  const winnable = useFlag('giveaways');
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
        : // The day's events, and the feed's Places that have a deal that day without one (Entdecken's "Mit Gruppen-Deal"):
          // each stands as its own pin with the deal mark.
          withDeals(
            pinsOf(
              (events ?? []).map((i) => ({
                giveaway: winnable ? pinGiveaway(i, now) : null,
                place: i.place,
                deal: i.deal && dealFor(i.deal, age),
                categories: i.categories,
              })),
            ),
            (places ?? []).filter((p) => typeof p.lat === 'number' && p.deal && dealFor(p.deal, age)),
          ),
    [filters.kind, events, places, age, winnable, now],
  );
  const router = useRouter();
  const tabFocused = useTabFocused();
  useTabUse('tabMap');
  const { pos: me, from } = useNear();
  const [centre, setCentre] = useState<LatLng>();
  // Another "where" picked (the pin on the bar): the camera flies there, like the locate button (set during render, as below).
  const where = whereIn(filters, slug);
  const whereKey = JSON.stringify([slug, where]);
  const [flownWhere, setFlownWhere] = useState(whereKey);
  if (flownWhere !== whereKey && region.city) {
    setFlownWhere(whereKey);
    const at = whereCentre(where, region.city, from);
    if (at) setCentre(at);
  }
  // The region's Places, in the town or distance step the feed is narrowed to.
  const all = useKept(useQuery(api.map.places, { ...scopeOf(filters, slug, region.city, from), now }), whereKey);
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
  // Another day or filter: the last pins stay until the next ones are there, so the map never blinks empty in between
  // (and offline they simply stay). Native pins can't fade, so this is the map's fade-through.
  const fresh = useMemo(() => withQuiet(found, all, range === 'tonight'), [found, all, range]);
  const mapPins = useKept(loading ? undefined : fresh) ?? fresh;
  const pins = useMemo(() => (!spot || mapPins.some((p) => p.id === spot.id) ? mapPins : [...mapPins, { ...spot, count: 0, deal: false, categories: [] }]), [mapPins, spot]);

  // The Place whose preview is open; its pin is the selected one. Without one, the pin "Auf Karte zeigen" came for.
  const { pin: picked, height } = useSelection();
  const { width } = useWindowDimensions();
  // A wide web window: the preview is a card beside the pins, starting at the edge the day bar starts at (TitledScreen's column).
  const wide = web && width > MaxContentWidth;
  const cardLeft = Math.max(space.lg, (width - MaxContentWidth) / 2 + space.lg);
  // Escape closes the web's card, as it closes a sheet there.
  useEffect(() => {
    if (!web || !picked) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && selectPin(undefined);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [picked]);

  // No connection on the first load: no pins and no word would leave a blank map that looks fine.
  const { offline, retry } = useOffline(loading);
  // A slow first load says so; a fast one, or another day over the pins that are there, never does.
  const empty = loading && !mapPins.length;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!empty) return;
    const id = setTimeout(() => setLate(true), waits.late);
    return () => {
      clearTimeout(id);
      setLate(false);
    };
  }, [empty]);
  const answer = useServerAnswer();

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
          {/* Comes and goes with the connection: it fades. One line and its next step, a retry (rule 12). A day with
              nothing on needs no word any more: the Places are on the map either way. */}
          {offline ? (
            <Appear>
              <Floating style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.xl, paddingStart: space.md, paddingEnd: space.xs }}>
                <ThemedText variant="subhead" accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
                  {t(answer ? 'common.serverTitle' : 'feed.errorTitle')}
                </ThemedText>
                <Button variant="plain" label={t('common.retry')} onPress={retry} />
              </Floating>
            </Appear>
          ) : empty && late ? (
            <Appear>
              <Floating style={{ alignSelf: 'center', borderRadius: radius.full, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
                <Sheen corner={radius.full} />
                <ThemedText variant="subhead" accessibilityLiveRegion="polite">
                  {t('feed.mapLoading')}
                </ThemedText>
              </Floating>
            </Appear>
          ) : null}
        </>
      }>
      {/* The map fills the screen under the title; its own controls start below it. */}
      {(inset) => (
        <View style={{ flex: 1 }}>
          <EventMap
            key={slug}
            style={{ flex: 1 }}
            topInset={inset.top}
            controls={inRow ? undefined : <MapControl>{locate}</MapControl>}
            pins={pins}
            play={tabFocused}
            me={me}
            centre={centre}
            focus={picked?.id ?? spot?.id}
            // What the preview covers, so the tapped pin moves into the room that is left.
            cover={!picked ? undefined : wide ? { left: cardLeft + mapCard } : { bottom: height && height + (web ? tabBarInset + space.sm : 0) }}
            onPinPress={(id) => {
              const pin = pins.find((p) => p.id === id);
              if (!pin) return;
              trackUse('mapPin', slug);
              const closed = !getSelection().pin;
              selectPin(pin);
              // iOS and Android: the sheet route, once; another pin only changes what the open sheet shows.
              if (!web && closed) router.push('/map-place' as Href);
            }}
            onMapPress={() => selectPin(undefined)}
          />
          {/* Web: the preview is a card over the map, as high as its content (a modal sheet would dim the map and lock
              it). Wide: at the top, where the day bar starts. Narrow: docked over the tab bar, where a sheet would rise. */}
          {web && picked ? (
            <Appear
              style={
                wide
                  ? { position: 'absolute', top: inset.top + space.lg, left: cardLeft, width: mapCard }
                  : { position: 'absolute', left: space.sm, right: space.sm, bottom: tabBarInset + space.sm }
              }>
              <View role="region" aria-label={picked.name} style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.background, boxShadow: shadow.floating }}>
                <PlacePreview pin={picked} onClose={() => selectPin(undefined)} />
              </View>
            </Appear>
          ) : null}
        </View>
      )}
    </TitledScreen>
  );
}
