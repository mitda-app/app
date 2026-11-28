import { useAction } from 'convex/react';
import { ConvexError } from 'convex/values';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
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
import { Sheet, useCloseSheet } from '@/components/sheet';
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
import { formatDate, formatTime } from '@/utils/format';
import { guestToken, type HomeStop } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { openNearby, openTransitRoute } from '@/utils/share';

const label = (s: Spot) => (s.area ? `${s.name}, ${s.area}` : s.name);
const spotIcon = { stop: 'transit', address: 'home', place: 'place' } as const;

/** Where home is (/home): your position, or an address, stop or town. Kept on this device only (docs/tech/TRANSIT.md). */
export function HomeSheet() {
  const { home, setHome } = useHomeStop();
  const { city } = useCity();
  const search = useAction(api.transit.search);
  const here = useAction(api.transit.here);
  const toast = useToast();
  const close = useCloseSheet();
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
      search({ text: q, guestToken: guestToken() })
        .catch(() => [])
        .then((spots) => live && setResults({ q, spots }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text, search]);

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
      pick({ name: spot ? label(spot) : t('home.myLocation'), ...at });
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
        placeholder={home?.name ?? t('home.searchHint', { city: city?.name ?? 'Chemnitz' })}
        value={text}
        onChangeText={setText}
        autoCapitalize="words"
        autoComplete="street-address"
        maxLength={80}
      />
      <StatusLine text={error} error />
      {/* Under the field: "Mein Standort" until there is something to look up, then skeleton, no match or the results,
          each fading into the next. It glides when the error line comes or goes. */}
      <Animated.View layout={slide}>
        <Swap id={q.length < 2 ? 'start' : shown === undefined ? 'loading' : shown.length === 0 ? 'empty' : 'results'}>
          {q.length < 2 ? (
            <Section>
              <ListRow icon="location" title={locating ? t('home.locating') : t('home.useLocation')} onPress={locating ? undefined : useMyLocation} />
            </Section>
          ) : shown === undefined ? (
            <Skeleton height={touchTarget * 2} />
          ) : shown.length === 0 ? (
            <Message icon="empty" title={t('home.noResults')} />
          ) : (
            <Section>
              {shown.map((s) => (
                <ListRow key={`${s.name}|${s.area}|${s.lat}`} icon={spotIcon[s.kind]} title={s.name} subtitle={s.area || undefined} onPress={() => pick({ name: label(s), lat: s.lat, lng: s.lng })} />
              ))}
            </Section>
          )}
        </Swap>
      </Animated.View>
    </Sheet>
  );
}

/** A time as a flamingo ticket, on its own line over the words (side by side it squeezed them). */
function Stub({ ms, icon = 'transit' }: { ms: number; icon?: 'transit' | 'walk' }) {
  return <StubTile icon={icon} big={formatTime(ms)} color={categoryColors.pink.soft} />;
}

/** The last connection leads with the time to leave (the sheet's promise), the departure under it. */
function Leave({ c }: { c: Connection }) {
  return (
    <View style={{ gap: space.xs }}>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {t('home.leave')}
      </ThemedText>
      <Stub ms={leaveAt(c)} icon={c.walkMin > 0 ? 'walk' : 'transit'} />
    </View>
  );
}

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
  const at = answer ? remindAt(answer) : null;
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
      toast.show(t(e instanceof ConvexError && e.data === 'rate limited' ? 'home.companionTooMany' : 'home.companionFailed'));
    } finally {
      setBusy(false);
    }
  };
  return <SwitchRow label={label} hint={hint} value={on} onValueChange={toggle} />;
}

/** The maps app the answer opens: the system's own on iOS, Google Maps elsewhere. iOS keeps a Google Maps row too. */
const mapsApp = process.env.EXPO_OS === 'ios' ? 'apple' : 'google';
// shortcut: GTFS stop names lead with their town ("Chemnitz, Morgenleite"); only the region's own city is dropped, so "Flöha, Bahnhof" keeps its town. Move to the import once a region names its stops differently.
const stopName = (stop: string, city: string) => {
  const [head, ...rest] = stop.split(/,\s*/);
  return head === city && rest.length ? rest.join(', ') : stop;
};

/**
 * "Wie komm ich heim?" on event, place and plan pages: one answer (when to leave, the walk, the departure) that opens the
 * route in the maps app (long-press: Google Maps on iOS), then the reminder switch (a taxi search when nothing runs). Home
 * is the button by the header. Without a home it asks once. `after`: the event's end, or now. `title` + `target` (page path) enable the reminder. `compact` (place
 * pages): the answer alone. `footerCredit={false}`: the page's footer carries the data credit (detail pages).
 */
export function WayHome({ from, after, title, target, compact, footerCredit = true }: { from: LatLng; after: number; title?: string; target?: string; compact?: boolean; footerCredit?: boolean }) {
  const router = useRouter();
  const { home, answer } = useWayHome(from, after);
  const { city } = useCity();

  if (!home) {
    return (
      // It glides when a block above it comes, goes or grows.
      <Animated.View layout={slide} style={{ gap: space.sm }}>
        <SectionHeader title={t('home.section')} />
        <Section>
          <ListRow icon="transit" title={t('home.ask')} subtitle={t('home.askHint')} onPress={() => router.push('/home')} />
        </Section>
      </Animated.View>
    );
  }

  const to = { lat: home.lat, lng: home.lng };
  const route = () => openTransitRoute(mapsApp, from, to);
  const cityName = city?.name ?? 'Chemnitz';
  const where = (stop: string, walkMin: number) => (walkMin > 0 ? t('home.fromWalk', { stop: stopName(stop, cityName), min: walkMin }) : t('home.from', { stop: stopName(stop, cityName) }));
  const live = answer?.kind === 'last' ? answer.last.live : answer?.kind === 'gone' ? answer.first.live : false;
  // Planned or live sits by the times it is about, not under the card.
  const status = live ? t('home.live') : t('home.planned');
  // Every answer opens the route: the maps app has live times and the alternatives. iOS keeps Google Maps on a long-press.
  const google = !compact && mapsApp === 'apple' ? { label: t('home.googleMaps'), onPress: () => openTransitRoute('google', from, to) } : undefined;
  const open = { accessibilityRole: 'link', accessory: 'external', onPress: route, longPress: google } as const;
  const result = !answer ? (
    // The shape of the usual answer (label, stub, walk, departure), so the card keeps its height when it arrives.
    <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xxs }}>
      <View style={{ marginBottom: space.xs, gap: space.xs }}>
        <Skeleton width="25%" height={type.subhead.lineHeight} />
        <Skeleton width="30%" height={type.displaySmall.lineHeight + space.xs * 2} />
      </View>
      <Skeleton width="50%" height={type.headline.lineHeight} />
      <Skeleton width="70%" height={type.subhead.lineHeight} />
    </View>
  ) : answer.kind === 'last' ? (
    <ListRow
      {...open}
      above={<Leave c={answer.last} />}
      title={answer.last.walkMin > 0 ? t('home.walkTo', { min: answer.last.walkMin, stop: stopName(answer.last.stop, cityName) }) : t('home.fromStop', { stop: stopName(answer.last.stop, cityName) })}
      subtitle={`${t('home.lastAt', { time: formatTime(answer.last.departs) })} · ${status}`}
    />
  ) : answer.kind === 'gone' ? (
    <ListRow {...open} above={<Stub ms={answer.first.departs} />} title={t('home.gone')} subtitle={`${where(answer.first.stop, answer.first.walkMin)} · ${status}`} />
  ) : answer.kind === 'walk' ? (
    <ListRow {...open} icon="home" title={t('home.walk', { min: answer.walkMin })} />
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
          compact ? undefined : (
            // Changing home is rare: a quiet button by the header, not a row in the answer. The street is enough to recognise it.
            <Button variant="plain" icon="home" label={home.name.split(',')[0]} accessibilityLabel={t('home.change', { name: home.name })} onPress={() => router.push('/home')} />
          )
        }
      />
      <Section footer={footerCredit ? t('home.credit') : undefined}>
        {/* The skeleton fades into the answer, and a new answer (a later night, live times) into the old. */}
        <Swap id={shownId}>{result}</Swap>
        {!compact && title && target ? <Companion from={from} after={after} title={title} target={target} home={home} answer={answer} /> : null}
        {answer?.kind === 'gone' || answer?.kind === 'unknown' ? (
          <ListRow accessibilityRole="link" icon="taxi" title={t('home.taxi')} accessory="external" onPress={() => openNearby('Taxi', from)} />
        ) : null}
      </Section>
    </Animated.View>
  );
}
