import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import { fitsAge } from '@convex/lib/age';
import { Button } from '@/components/button';
import { cardSurface, SectionHeader } from '@/components/card';
import { GiveawayHem } from '@/components/card-frame';
import { DealTiers } from '@/components/deal-box';
import { ListRow, Section } from '@/components/form';
import { hoursLabel } from '@/components/hours';
import { Appear, Swap } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { StubTile } from '@/components/stub-tile';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColor, space, unfitOpacity } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useOpenGiveaway } from '@/hooks/use-giveaway';
import { useKept } from '@/hooks/use-kept';
import { useNearText } from '@/hooks/use-near';
import { useNow } from '@/hooks/use-now';
import { useDealState } from '@/hooks/use-tonight';
import { t } from '@/i18n';
import { teaserFor } from '@/screens/feed/event-card';
import { dayOptions, useWhen } from '@/screens/feed/filters';
import { alsoLine, formatDay, formatDayOfMonth, formatPrice, formatRun, formatShort, formatTime } from '@/utils/format';
import type { Pin } from '@/utils/map-pins';
import { useRoute } from '@/utils/place-route';
import { openInMaps } from '@/utils/share';

import { selectPin, setPreviewHeight, useSelection } from './selection';

const web = process.env.EXPO_OS === 'web';

/**
 * A Place's preview on the map (mock-up v145-suche-karte, "Karte"): its name, one meta line as on Place cards ("Offen
 * bis 2 · 6 Min. zu Fuß"), its deal for the picked day as the tier row of the Place page and the claim sheet, up to two of that day's events as the
 * Place page lists them, and "Ansehen" beside "Route". Without an answer yet (or offline) it shows what the pin knows:
 * the name, the distance and both actions. `onClose`: on the web, where it is a card over the map with a close button.
 */
export function PlacePreview({ pin, onClose }: { pin: Pin; onClose?: () => void }) {
  const router = useRouter();
  const { range, now } = useWhen();
  const tz = useCity().city?.timezone;
  const { age } = useAge();
  // Another day keeps the last answer for this Place until the new one is there; another Place starts empty.
  const place = useKept(useQuery(api.map.place, { id: pin.id, range, now }), pin.id);
  const near = useNearText(place ?? pin);
  const win = useOpenGiveaway(pin);
  const route = useRoute(place);
  const insets = useSafeAreaInsets();
  // "Läuft jetzt" / "Heute ab 21:00" speak of today: another day's deal stands without it.
  const state = useDealState(place?.deal, pin.id);
  const tier = teaserFor(place?.deal ?? null, age)?.firstTier;

  // A moving clock (the day's `now` stays put): "Offen bis 2" turns over while the preview is open.
  const clock = useNow();
  const hours = place ? hoursLabel(place.hours, clock, tz) : null;
  // A preview never says "we don't know" (as the cards): unknown hours are left out.
  const meta = [hours !== t('hours.unknown') && hours, near].filter(Boolean).join(' · ');
  const events = place?.events ?? [];
  const day = dayOptions(now, tz).find((o) => o.value === range)?.label;
  // On the web the preview stays over the map, so the page is pushed; a sheet route gives way to it (as the share sheet does).
  const go = (href: Parameters<typeof router.push>[0]) => (web ? router.push(href) : router.replace(href));

  return (
    // iOS floats the sheet over the home indicator, so it covers that much more of the map than its content is high.
    <View onLayout={(e) => setPreviewHeight(Math.ceil(e.nativeEvent.layout.height) + (process.env.EXPO_OS === 'ios' ? insets.bottom : 0))}>
      <Sheet
        title={pin.name}
        body={place === null ? t('common.notFound') : meta || undefined}
        onClose={onClose}
        // It stays open over the live map: a visible way out, on every platform (owner, 2026-12-08).
        closable
        actions={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {place === null ? null : (
              <Button
                icon="eye"
                label={t('action.view')}
                accessibilityRole="link"
                style={{ flex: 1 }}
                // One event that day: it is what the pin was about. Else the Place, with everything on there.
                onPress={() => go(place?.total === 1 ? { pathname: '/e/[id]', params: { id: events[0]._id } } : { pathname: '/p/[id]', params: { id: pin.id } })}
              />
            )}
            <Button variant="plain" icon="directions" label={t('action.route')} accessibilityRole="link" onPress={place ? route.open : () => void openInMaps(pin.name, pin)} />
          </View>
        }>
        {win && pin.giveaway ? (
          // What there is to win here that day, leading to the event it is for.
          <Touchable accessibilityRole="link" style={cardSurface} onPress={() => go({ pathname: '/e/[id]', params: { id: pin.giveaway!.eventId } })}>
            <GiveawayHem title={win.title} line={win.line} />
          </Touchable>
        ) : null}
        {tier ? (
          // The deal as its page and the claim sheet show it (owner, 2026-12-14): the first tier's row, its state under it.
          <Appear style={{ gap: space.sm }}>
            <DealTiers tiers={[{ ...tier, condition: tier.note ?? null }]} />
            {range === 'tonight' && state ? (
              <Swap id={state}>
                <ThemedText variant="label" tone="dealText">
                  {state}
                </ThemedText>
              </Swap>
            ) : null}
          </Appear>
        ) : null}
        {events.length ? (
          <Appear style={{ gap: space.sm }}>
            {place && place.total > 1 && day ? <SectionHeader title={t('map.here', { day })} /> : null}
            <Section>
              {events.map((e) => {
                const fits = fitsAge(e, age);
                const price = formatPrice(e);
                const run = formatRun(e);
                return (
                  // The Place page's row for an event: the date tile in its category's colour, greyed outside the viewer's age.
                  <View key={e._id} style={fits ? undefined : { opacity: unfitOpacity }}>
                    <ListRow
                      accessibilityRole="link"
                      accessibilityLabel={fits ? undefined : [e.title, run ?? formatShort(e.startsAt), t('feed.ageNoFit')].join(', ')}
                      leading={<StubTile caption={formatDay(e.startsAt)} big={formatDayOfMonth(e.startsAt)} color={categoryColor(e.categories).soft} />}
                      meta={run ?? formatTime(e.startsAt)}
                      title={e.title}
                      // One event on several dates once, its later ones quietly under it (mock-up termine.html).
                      subtitle={alsoLine(e.also, e.startsAt) ?? undefined}
                      trailing={
                        price ? (
                          <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                            {price}
                          </ThemedText>
                        ) : undefined
                      }
                      onPress={() => go({ pathname: '/e/[id]', params: { id: e._id } })}
                    />
                  </View>
                );
              })}
            </Section>
          </Appear>
        ) : null}
      </Sheet>
    </View>
  );
}

/**
 * The preview as a sheet route (/map-place, iOS and Android): the app's sheet at its lowest detent, with the map live
 * and undimmed above it. It shows the Place the map has selected; with none (a tap on the map, a reload) it closes itself,
 * and closing it lets go of the selection.
 */
export function PreviewSheet() {
  const { pin } = useSelection();
  const back = useGoBack();
  useEffect(() => () => selectPin(undefined), []);
  useEffect(() => {
    if (!pin) back();
  }, [pin, back]);
  return pin ? <PlacePreview pin={pin} /> : null;
}
