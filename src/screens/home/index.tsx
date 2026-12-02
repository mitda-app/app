import { useAction } from 'convex/react';
import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { leaveAt, remindAt } from '@convex/lib/reminder';
import type { Connection, LatLng, Spot } from '@convex/lib/transit';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Field, ListRow, Section, SwitchRow } from '@/components/form';
import { slide, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Sheet, useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { StatusLine } from '@/components/status-line';
import { StubTile } from '@/components/stub-tile';
import { useToast } from '@/components/toast';
import { categoryColors, space, touchTarget, type } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { canRemind, useHeimweg } from '@/hooks/use-heimweg';
import { useHomeStop, useWayHome } from '@/hooks/use-home';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { heimwegSupported } from '@/live/heimweg';
import { visitorPlatform } from '@/utils/app-links';
import { formatDate, formatTime } from '@/utils/format';
import { guestToken, type HomeStop } from '@/utils/guest';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';
import { openNearby, openRoute, openTransitRoute } from '@/utils/share';

const label = (s: Spot) => (s.area ? `${s.name}, ${s.area}` : s.name);
/** Street and number, or the stop without its leading town ("Wurzen, Bahnhof" → "Bahnhof"); a town stays itself. */
const short = (s: Spot) => {
  const [head, ...rest] = s.name.split(/,\s*/);
  return s.kind === 'stop' && rest.length ? rest.join(', ') : s.kind === 'address' ? s.name : head;
};
const spotIcon = { stop: 'transit', address: 'home', place: 'place' } as const;

/** Where home is (/home): your position, or an address, stop or town. Kept on this device only (docs/tech/TRANSIT.md). */
export function HomeSheet() {
  const { home, setHome } = useHomeStop();
  const { city } = useCity();
  const search = useAction(api.transit.search);
  const here = useAction(api.transit.here);
  const toast = useToast();
  const close = useGoBack();
  // Results lean toward the event or place the sheet came from (`/home?lat=&lng=`), else toward the city.
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const nearLat = Number(params.lat ?? city?.lat);
  const nearLng = Number(params.lng ?? city?.lng);
  const [text, setText] = useState('');
  const [results, setResults] = useState<{ q: string; spots: Spot[] }>();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const q = text.trim();
    if (q.length < 2) return;
    let live = true;
    // Wait for a pause in typing: one search per word, not per letter.
    const timer = setTimeout(() => {
      const near = Number.isFinite(nearLat) && Number.isFinite(nearLng) ? { lat: nearLat, lng: nearLng } : undefined;
      search({ text: q, near, guestToken: guestToken() })
        .catch(() => [])
        .then((spots) => live && setResults({ q, spots }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text, search, nearLat, nearLng]);

  const pick = (next: HomeStop) => {
    haptic.success();
    setHome(next);
    close();
  };

  const useMyLocation = async () => {
    setError(undefined);
    setLocating(true);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) throw new Error(t('home.locationDenied'));
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const at = { lat: coords.latitude, lng: coords.longitude };
      const spot = await here({ at, guestToken: guestToken() }).catch(() => null);
      pick({ name: spot ? label(spot) : t('home.myLocation'), short: spot ? short(spot) : undefined, ...at });
    } catch (e) {
      haptic.error();
      setError(e instanceof Error && e.message === t('home.locationDenied') ? e.message : t('home.locationFailed'));
    } finally {
      setLocating(false);
    }
  };

  const q = text.trim();
  // The last matches stay up while the next letters are looked up, so typing doesn't blink back to the skeleton.
  const shown = useKept(q.length >= 2 && results?.q === q ? results.spots : undefined, q.length >= 2);

  return (
    <Sheet
      title={t('home.title')}
      body={t('home.body')}
      actions={
        home ? (
          <Button
            variant="plain"
            tone="destructive"
            label={t('home.remove')}
            onPress={() => {
              setHome(null);
              haptic.success();
              toast.show(t('home.removed'));
              close();
            }}
          />
        ) : null
      }
      footnote={t('home.private')}>
      {/* Search first; the keyboard offers the person's own address (street-address autofill). Edges line up with the rows. */}
      <Field
        flush
        label={t('home.search')}
        placeholder={home?.name ?? t('home.searchHint', { city: city?.name ?? DEFAULT_CITY_NAME })}
        value={text}
        onChangeText={setText}
        autoCapitalize="words"
        autoComplete="street-address"
        maxLength={80}
      />
      <StatusLine text={error} error />
      {/* Under the field: "Meinen Standort" until there is something to look up, then skeleton, no match or the results,
          each fading into the next. It glides when the error line comes or goes. */}
      <Animated.View layout={slide}>
        <Swap id={q.length < 2 ? 'start' : shown === undefined ? 'loading' : shown.length === 0 ? 'empty' : 'results'}>
          {q.length < 2 ? (
            // An action, not a page: a button under the field, not a row with a chevron.
            <Button variant="tonal" icon="location" label={locating ? t('home.locating') : t('home.useLocation')} busy={locating} onPress={useMyLocation} />
          ) : shown === undefined ? (
            <Skeleton height={touchTarget * 2} />
          ) : shown.length === 0 ? (
            <Message icon="empty" title={t('home.noResults')} />
          ) : (
            <Section>
              {shown.map((s) => (
                <ListRow key={`${s.name}|${s.area}|${s.lat}`} icon={spotIcon[s.kind]} title={s.name} subtitle={s.area || undefined} onPress={() => pick({ name: label(s), short: short(s), lat: s.lat, lng: s.lng, ...(s.kind === 'stop' && { stop: true }) })} />
              ))}
            </Section>
          )}
        </Swap>
      </Animated.View>
    </Sheet>
  );
}

/** The answer's one number as a flamingo ticket with a word beside it, on its own line over the row (side by side with the title it squeezed them). */
function Stub({ icon, big, beside }: { icon: 'transit' | 'walk'; big: string; beside: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <StubTile icon={icon} big={big} color={categoryColors.pink.soft} />
      <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
        {beside}
      </ThemedText>
    </View>
  );
}

/** The last connection leads with the time to leave (the sheet's promise); the tram says it is a ride, not a walk home. */
const Leave = ({ c }: { c: Connection }) => <Stub icon="transit" big={formatTime(leaveAt(c))} beside={t('home.leave')} />;

/**
 * "Heimweg begleiten": push 30 min before leaving, a push only when the answer changes, and the Live Activity / Live
 * Update on the night (docs/tech/TRANSIT.md "Night reminder"). One switch for all of it; native only.
 */
function Companion(props: Parameters<typeof useHeimweg>[0]) {
  const toast = useToast();
  const { on, available, answer, turnOn, turnOff } = useHeimweg(props);
  const [busy, setBusy] = useState(false);
  if (!available || (!on && !canRemind(props.answer))) return null;
  // The label says what happens ("Erinnere mich um 01:39"), so it needs no hint; without a push time ahead, the general one.
  // The card's own answer, so the label and the card never disagree; the server's newest stands in without one.
  const shown = props.answer ?? answer;
  const at = shown ? remindAt(shown) : null;
  const label = at ? t(on ? 'home.remindingAt' : 'home.remindAt', { time: formatTime(at) }) : t('home.companion');
  const hint = on ? (heimwegSupported() ? t('home.companionLive') : undefined) : at ? undefined : t('home.companionHint');
  const toggle = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      if (!next) {
        await turnOff();
        haptic.select();
      } else if (await turnOn()) {
        haptic.success();
        toast.show(t('home.companionOn'));
      } else {
        haptic.error();
        toast.show(t('home.pushDenied'));
      }
    } catch (e) {
      haptic.error();
      toast.show(t(errorCode(e) === 'rate limited' ? 'home.companionTooMany' : 'home.companionFailed'));
    } finally {
      setBusy(false);
    }
  };
  return <SwitchRow label={label} hint={hint} value={on} onValueChange={toggle} />;
}

// shortcut: GTFS stop names lead with their town ("Chemnitz, Morgenleite"); only the region's own city is dropped, so "Flöha, Bahnhof" keeps its town. Move to the import once a region names its stops differently.
const stopName = (stop: string, city: string) => {
  const [head, ...rest] = stop.split(/,\s*/);
  return head === city && rest.length ? rest.join(', ') : stop;
};

/**
 * "Wie komm ich heim?" on event, place and plan pages: one answer (when to leave, the walk, the departure) that opens the
 * route in the maps app (long-press: Google Maps on iOS), then the reminder switch (a taxi search when nothing runs). Home
 * is the button by the header. Without a home it asks once. `after`: the event's end, or now. `title` + `target` (page path) enable the reminder. `compact` (place
 * pages): the answer and the home button, no reminder or Google Maps. `footerCredit={false}`: the page's footer carries the data credit (detail pages).
 */
export function WayHome({ from, after, title, target, compact, footerCredit = true }: { from: LatLng; after: number; title?: string; target?: string; compact?: boolean; footerCredit?: boolean }) {
  const { home, answer } = useWayHome(from, after);
  const { city } = useCity();

  if (!home) {
    return (
      // It glides when a block above it comes, goes or grows.
      <Animated.View layout={slide} style={{ gap: space.sm }}>
        <SectionHeader title={t('home.section')} />
        <Section>
          <ListRow icon="transit" title={t('home.ask')} subtitle={t('home.askHint')} href={{ pathname: '/home', params: { lat: String(from.lat), lng: String(from.lng) } }} />
        </Section>
      </Animated.View>
    );
  }

  // The maps app the answer opens: the system's own on an iPhone (the app or Safari), Google Maps elsewhere; iOS keeps Google Maps on a long-press.
  const mapsApp = visitorPlatform() === 'ios' ? 'apple' : 'google';
  const to = { lat: home.lat, lng: home.lng };
  const route = () => openTransitRoute(mapsApp, from, to);
  const walkRoute = () => openRoute(from, to, 'walk');
  const cityName = city?.name ?? DEFAULT_CITY_NAME;
  const live = answer?.kind === 'last' ? answer.last.live : answer?.kind === 'gone' ? answer.first.live : false;
  // A notice under the card, with the data credit where the page has none of its own.
  const status = live ? t('home.live') : t('home.planned');
  // Every answer opens the route: the maps app has live times and the alternatives. iOS keeps Google Maps on a long-press.
  const google = !compact && mapsApp === 'apple' ? { label: t('home.googleMaps'), onPress: () => openTransitRoute('google', from, to) } : undefined;
  const open = { accessibilityRole: 'link', accessory: 'external', onPress: route, longPress: google } as const;
  const result = !answer ? (
    // The shape of the usual answer (stub, connection, walk), so the card keeps its height when it arrives.
    <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xxs }}>
      <View style={{ marginBottom: space.xs }}>
        <Skeleton width="30%" height={type.displaySmall.lineHeight + space.xs * 2} />
      </View>
      <Skeleton width="50%" height={type.headline.lineHeight} />
      <Skeleton width="70%" height={type.subhead.lineHeight} />
    </View>
  ) : answer.kind === 'last' ? (
    <ListRow
      {...open}
      above={<Leave c={answer.last} />}
      title={t('home.lastFrom', { time: formatTime(answer.last.departs), stop: stopName(answer.last.stop, cityName) })}
      subtitle={answer.last.walkMin > 0 ? t('home.walkToStop', { min: answer.last.walkMin }) : undefined}
    />
  ) : answer.kind === 'gone' ? (
    // Nothing tonight: said plainly, the first one in the morning as the way out.
    <ListRow
      {...open}
      icon="transit"
      title={t('home.unknown')}
      subtitle={t('home.firstFrom', { time: formatTime(answer.first.departs), stop: stopName(answer.first.stop, cityName) })}
    />
  ) : answer.kind === 'walk' ? (
    // Home is close: the walk in the same ticket as a departure; the row opens walking directions (no Google long-press: it would be transit).
    <ListRow {...open} onPress={walkRoute} longPress={undefined} above={<Stub icon="walk" big={t('home.walkMin', { min: answer.walkMin })} beside={t('home.walk')} />} />
  ) : answer.kind === 'unpublished' ? (
    <ListRow {...open} icon="transit" title={t('home.unpublished', { date: formatDate(answer.until) })} subtitle={t('home.unpublishedHint')} />
  ) : (
    <ListRow {...open} icon="transit" title={t('home.unknown')} />
  );
  const shownId = !answer ? 'loading' : answer.kind === 'last' ? answer.last.departs : answer.kind === 'gone' ? answer.first.departs : answer.kind;

  return (
    // It glides when a block above it comes, goes or grows; the rows an answer adds (reminder, taxi) grow it on a spring.
    <Animated.View layout={slide} style={{ gap: space.sm }}>
      <SectionHeader
        title={t('home.section')}
        accessory={
          // Changing home is rare: a quiet button by the header, not a row in the answer. The street is enough to recognise it.
          <Button
            variant="plain"
            truncate
            icon="home"
            label={home.short ?? home.name.split(',')[0]}
            accessibilityLabel={t('home.change', { name: home.name })}
            href={{ pathname: '/home', params: { lat: String(from.lat), lng: String(from.lng) } }}
            // Flush with the card's edge, not inset by a button's padding.
            style={{ paddingHorizontal: 0 }}
          />
        }
      />
      <Section footer={[answer?.kind === 'last' || answer?.kind === 'gone' ? status : null, footerCredit ? t('home.credit') : null].filter(Boolean).join(' · ') || undefined}>
        {/* The skeleton fades into the answer, and a new answer (a later night, live times) into the old. */}
        <Swap id={shownId}>{result}</Swap>
        {/* Native only (the web has no reminders): an empty Companion would still get the section's hairline. */}
        {!compact && title && target && process.env.EXPO_OS !== 'web' ? <Companion from={from} after={after} title={title} target={target} home={home} answer={answer} /> : null}
        {answer?.kind === 'gone' || answer?.kind === 'unknown' ? (
          <ListRow accessibilityRole="link" icon="taxi" title={t('home.taxi')} accessory="external" onPress={() => openNearby('Taxi', from)} />
        ) : null}
      </Section>
    </Animated.View>
  );
}
