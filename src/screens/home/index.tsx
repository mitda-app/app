import { useAction } from 'convex/react';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { leaveAt, remindAt } from '@convex/lib/reminder';
import { CITY_TZ, HOUR, MIN, wallClock } from '@convex/lib/time';
import { clockAt, toHome, type Connection, type HomeAnswer, type LatLng, type Spot, type WayAnswer } from '@convex/lib/transit';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { DateDialog } from '@/components/date-dialog';
import { DetailChapter, DetailScroll } from '@/components/detail';
import { MenuPill } from '@/components/menu-pill';
import { DateTimeField, Field, ListRow, Section, SwitchRow } from '@/components/form';
import { slide, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Sheet, useGoBack } from '@/components/sheet';
import { Skeleton, SkeletonRows } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { StatusLine } from '@/components/status-line';
import { StubTile } from '@/components/stub-tile';
import { useToast } from '@/components/toast';
import { categoryColors, duration, space, type } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { canRemind, useHeimweg } from '@/hooks/use-heimweg';
import { useHomeStop, useWay } from '@/hooks/use-home';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { heimwegSupported } from '@/live/heimweg';
import { heimwegRefs } from '@/live/heimweg-refs';
import { visitorPlatform } from '@/utils/app-links';
import { deviceValue } from '@/utils/device-value';
import { formatDate, formatTime } from '@/utils/format';
import { guestToken, type HomeStop } from '@/utils/guest';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';
import { openNearby, openRoute, openTransitRoute } from '@/utils/share';
const spotLabel = (s: Spot) => (s.area ? `${s.name}, ${s.area}` : s.name);
/** Street and number, or the stop without its leading town ("Wurzen, Bahnhof" → "Bahnhof"); a town stays itself. */
const short = (s: Spot) => {
  const [head, ...rest] = s.name.split(/,\s*/);
  return s.kind === 'stop' && rest.length ? rest.join(', ') : s.kind === 'address' ? s.name : head;
};
const spotIcon = { stop: 'transit', address: 'home', place: 'place' } as const;

/** Where home is (/home): your position, or an address, stop or town. Kept on this device only (docs/tech/TRANSIT.md). */
function HomeStopSheet() {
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
    const before = home;
    setHome(next);
    close();
    toast.show(t('home.saved'), { undo: () => setHome(before ?? null) });
  };

  const useMyLocation = async () => {
    setError(undefined);
    setLocating(true);
    // No `throw`, `finally` or `?:` in the try: the compiler skips a component with one.
    const fail = (message: string) => {
      haptic.error();
      setError(message);
      setLocating(false);
    };
    let position: Location.LocationObject;
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return fail(t('home.locationDenied'));
      position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    } catch {
      return fail(t('home.locationFailed'));
    }
    const at = { lat: position.coords.latitude, lng: position.coords.longitude };
    const spot = await here({ at, guestToken: guestToken() }).catch(() => null);
    pick({ name: spot ? spotLabel(spot) : t('home.myLocation'), short: spot ? short(spot) : undefined, ...at });
    setLocating(false);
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
              const before = home;
              setHome(null);
              haptic.success();
              toast.show(t('home.removed'), { undo: () => setHome(before ?? null) });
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
            <SkeletonRows />
          ) : shown.length === 0 ? (
            <Message icon="empty" title={t('home.noResults')} />
          ) : (
            <Section tiles>
              {shown.map((s) => (
                <ListRow key={`${s.name}|${s.area}|${s.lat}`} icon={spotIcon[s.kind]} title={s.name} subtitle={s.area || undefined} onPress={() => pick({ name: spotLabel(s), short: short(s), lat: s.lat, lng: s.lng, ...(s.kind === 'stop' && { stop: true }) })} />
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

/** The connection leads with the time to leave (the sheet's promise); the tram says it is a ride, not a walk home. */
const Leave = ({ c }: { c: Connection }) => <Stub icon="transit" big={formatTime(leaveAt(c))} beside={t('home.leave')} />;

/**
 * "Heimweg begleiten": push 30 min before leaving, a push only when the answer changes, and the Live Activity / Live
 * Update on the night (docs/tech/TRANSIT.md "Night reminder"). One switch for all of it; native only.
 * `answer`: what the card shows, as the reminder would keep it.
 */
function Companion({ answer: card, ...props }: Parameters<typeof useHeimweg>[0] & { answer: HomeAnswer }) {
  const toast = useToast();
  const { on, available, answer, turnOn, turnOff } = useHeimweg(props);
  const [busy, setBusy] = useState(false);
  if (!available || (!on && !canRemind(card))) return null;
  // The label says what happens ("Erinnere mich um 01:39"), so the hint only adds what the server keeps for it; without a push time ahead, the general one too.
  // Off: the card's answer, which is what the switch would set. On: the reminder's own (the server re-checks it, and
  // it may be set for another moment than the card shows now), so the label never names a push that will not come.
  const shown = on ? (answer ?? card) : card;
  const at = remindAt(shown);
  const label = at ? t(on ? 'home.remindingAt' : 'home.remindAt', { time: formatTime(at) }) : t('home.companion');
  const hint = [on ? heimwegSupported() && t('home.companionLive') : !at && t('home.companionHint'), t('home.companionStored')].filter(Boolean).join(' ');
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
        toast.show(t('common.pushOff'));
      }
    } catch (e) {
      haptic.error();
      toast.show(t(errorCode(e) === 'rate limited' ? 'home.companionTooMany' : 'common.error'));
    }
    setBusy(false); // not in a `finally`: the compiler skips a component with one
  };
  return <SwitchRow label={label} hint={hint} value={on} onValueChange={toggle} />;
}

// shortcut: GTFS stop names lead with their town ("Chemnitz, Morgenleite"); only the region's own city is dropped, so "Flöha, Bahnhof" keeps its town. Move to the import once a region names its stops differently.
export const stopName = (stop: string, city: string) => {
  const [head, ...rest] = stop.split(/,\s*/);
  return head === city && rest.length ? rest.join(', ') : stop;
};

// "Wann willst du los?" (docs/tech/TRANSIT.md): the moment the answer is for.
type Moment = 'now' | 'end' | 'time';
// The time picked per page ("Uhrzeit"), for this session: the system's dialog (Android) or the sheet (iOS, web) writes
// it, the card reads it.
const picked = deviceValue<Record<string, number>>({});
const pickTime = (key: string, at: number) => picked.set({ ...picked.get(), [key]: at });
const STEP = 5 * MIN;
/** The picker speaks device time, the timetable city time: the city's hour and minute go in and come back the same way (as in the plan's "Wann?"). */
const fieldValue = (at: number) => {
  const clock = wallClock(at, CITY_TZ);
  return new Date().setHours(clock.h, clock.min, 0, 0);
};
const fromField = (anchor: number, ms: number) => clockAt(anchor, new Date(ms).getHours(), new Date(ms).getMinutes(), CITY_TZ);

/**
 * "Uhrzeit" on iOS and the web (`/home?when=<ms>&key=<page>&anchor=<ms>`): the time field on a sheet of its own, as
 * every short input. Each pick counts at once, the card behind it follows. Android opens the system's dialog instead.
 */
function WhenSheet({ when, pageKey, anchor }: { when: number; pageKey: string; anchor: number }) {
  const close = useGoBack();
  const at = useSyncExternalStore(picked.subscribe, picked.get, picked.get)[pageKey] ?? when;
  return (
    <Sheet title={t('home.when')} actions={<Button label={t('common.done')} onPress={close} />}>
      <Section>
        <DateTimeField mode="time" label={t('home.whenTime')} value={fieldValue(at)} onChange={(ms) => pickTime(pageKey, fromField(anchor, ms))} />
      </Section>
    </Sheet>
  );
}

/** The `/home` route: where home is, or (opened by "Uhrzeit") when to leave. */
export function HomeSheet() {
  const p = useLocalSearchParams<{ when?: string; key?: string; anchor?: string }>();
  const [when, anchor] = [Number(p.when), Number(p.anchor)];
  return p.when && p.key && Number.isFinite(when) && Number.isFinite(anchor) ? <WhenSheet when={when} pageKey={p.key} anchor={anchor} /> : <HomeStopSheet />;
}

// The maps app the answer opens: the system's own on an iPhone (the app or Safari), Google Maps elsewhere.
const mapsApp = () => (visitorPlatform() === 'ios' ? 'apple' : 'google');

// Quiet lines under the title, one per fact.
const lines = (...all: (string | false | null | undefined)[]) => all.filter(Boolean).join('\n') || undefined;

/** The one answer of `WayHome` with the moment it is for, or its skeleton while there is none. */
function AnswerRow({ shown, from, to, cityName, compact }: { shown?: { answer: WayAnswer; mode: Moment; at: number }; from: LatLng; to: LatLng; cityName: string; compact?: boolean }) {
  if (!shown) {
    return (
      // The shape of the usual answer (stub, connection, walk, deadline), so the card keeps its height when it arrives.
      <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xxs }}>
        <View style={{ marginBottom: space.xs }}>
          <Skeleton width="30%" height={type.displaySmall.lineHeight + space.xs * 2} />
        </View>
        <Skeleton line="headline" width="50%" row={1} />
        <Skeleton line="subhead" width="70%" row={2} />
        <Skeleton line="subhead" width="60%" row={3} />
      </View>
    );
  }
  const a = shown.answer;
  const app = mapsApp();
  const stopWords = (c: Connection) => ({ time: formatTime(c.departs), stop: stopName(c.stop, cityName) });
  // Every answer opens the route: the maps app has live times and the alternatives. iOS keeps Google Maps on a long-press.
  const google = !compact && app === 'apple' ? { label: t('home.googleMaps'), onPress: () => openTransitRoute('google', from, to) } : undefined;
  const open = { accessibilityRole: 'link', accessory: 'external', onPress: () => openTransitRoute(app, from, to), longPress: google } as const;
  switch (a.kind) {
    case 'next':
      // The connection for the moment, and under it the night's last one as the deadline.
      return (
        <ListRow
          {...open}
          above={<Leave c={a.next} />}
          title={t('home.goFrom', stopWords(a.next))}
          subtitle={lines(a.next.walkMin > 0 && t('home.walkToStop', { min: a.next.walkMin }), a.last && t('home.lastToday', { time: formatTime(a.last.departs) }))}
        />
      );
    case 'before':
      // Nothing runs after the moment: the last one before it, said so, and the first one in the morning. Only here the row says "Letzte".
      return (
        <ListRow
          {...open}
          above={<Leave c={a.last} />}
          title={t('home.lastFrom', stopWords(a.last))}
          subtitle={lines(
            t(shown.mode === 'end' ? 'home.beforeEnd' : 'home.beforeTime', { time: formatTime(shown.at) }),
            a.first && t('home.firstMorning', { time: formatTime(a.first.departs) }),
          )}
        />
      );
    case 'gone':
      // Nothing tonight: said plainly, the first one in the morning as the way out.
      return <ListRow {...open} icon="transit" title={t('home.unknown')} subtitle={t('home.firstFrom', stopWords(a.first))} />;
    case 'walk':
      // Home is close: the walk in the same ticket as a departure; the row opens walking directions (no Google long-press: it would be transit).
      return <ListRow {...open} onPress={() => openRoute(from, to, 'walk')} longPress={undefined} above={<Stub icon="walk" big={t('home.walkMin', { min: a.walkMin })} beside={t('home.walk')} />} />;
    case 'unpublished':
      return <ListRow {...open} icon="transit" title={t('home.unpublished', { date: formatDate(a.until) })} subtitle={t('home.unpublishedHint')} />;
    case 'down':
      // The timetable is not answering: that is all we know. A train may well run, so no "no connection" and no taxi.
      return <ListRow icon="transit" title={t('home.down')} />;
    default:
      return <ListRow {...open} icon="transit" title={t('home.unknown')} />;
  }
}

/**
 * "Wie komm ich heim?" on event, place and plan pages. Under the header (home is the button beside it) a switch says
 * for when: "Jetzt", "Zum Ende" (with `end`, the event's own end time; then the default) or a picked "Uhrzeit". One
 * answer row: the first connection from that moment on (when to leave, the departure, the walk) with the night's last
 * one under it as the deadline; when nothing runs after the moment, the last one before it, said so. The row opens the
 * route in the maps app (long-press: Google Maps on iOS). Then the reminder switch (not under "Jetzt"), a taxi search
 * when nothing runs, and a retry when the timetable is not answering. Without a home it asks once.
 * `after`: the event's end (a default one when it has none), or now: the night the reminder belongs to. `title` +
 * `target` (page path) enable the reminder. `compact` (place pages): no reminder or Google Maps.
 * `footerCredit={false}`: the page's footer carries the data credit (detail pages).
 * `chapter`: on an event or place page its title is a chapter of the page (`DetailChapter`), the size of the others.
 * The moment and the way to change home are one quiet menu by the title (owner, 2026-12-09: the three-part switch
 * between "Jetzt", "Zum Ende" and "Uhrzeit" did not look or feel good): the pill says the moment, its menu changes it.
 */
export function WayHome({ from, after, end, title, target, compact, footerCredit = true, chapter }: { from: LatLng; after: number; end?: number; title?: string; target?: string; compact?: boolean; footerCredit?: boolean; chapter?: boolean }) {
  const { city } = useCity();
  const router = useRouter();
  // "Jetzt" moves on every five minutes: a page left open asks again then, not every minute.
  const now = useNow(STEP);
  const pageKey = target ?? `${from.lat},${from.lng}`;
  const times = useSyncExternalStore(picked.subscribe, picked.get, picked.get);
  // A reminder already set on this page: the card opens on the moment it is for (the server's, kept in step by
  // <HeimwegSync />: it follows a moved event), until the person picks another.
  const reminder = useSyncExternalStore(heimwegRefs.subscribe, heimwegRefs.get, heimwegRefs.get)[target ?? ''];
  const set = reminder?.at;
  const time = times[pageKey] ?? (set !== end ? set : undefined);
  const [chosen, setMoment] = useState<Moment>();
  // The person's pick as long as it still has a time, else the reminder's, else the event's end.
  const gone = (chosen === 'time' && time === undefined) || (chosen === 'end' && end === undefined);
  const mode: Moment = gone ? 'now' : (chosen ?? (set !== undefined && set !== end ? 'time' : end !== undefined ? 'end' : 'now'));
  const at = mode === 'now' ? now : mode === 'end' ? end! : time!;
  const { home, answer, retry } = useWay(from, at);
  // The answer stays while the next moment's loads: it swaps in place, with no skeleton in between.
  const fresh = useMemo(() => (answer ? { answer, mode, at } : undefined), [answer, mode, at]);
  const shown = useKept(fresh, home ? `${home.lat},${home.lng}` : '');
  const [dialog, setDialog] = useState(false); // Android: the system's time dialog is open

  // Opened from the live surface or a reminder's push (`?heim=1`): this section comes into view (event pages).
  const { heim } = useLocalSearchParams<{ heim?: string }>();
  const scrollTo = useContext(DetailScroll);
  const y = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!heim) return;
    // After the page has laid out and arrived.
    const id = setTimeout(() => {
      if (y.current !== undefined) scrollTo(y.current);
      router.setParams({ heim: undefined });
    }, duration.enter);
    return () => clearTimeout(id);
  }, [heim, scrollTo, router]);

  if (!home) {
    return (
      // It glides when a block above it comes, goes or grows.
      <Animated.View layout={slide} style={{ gap: chapter ? space.xl : space.sm }}>
        {chapter ? <DetailChapter title={t('home.section')} /> : <SectionHeader title={t('home.section')} />}
        <Section tiles>
          <ListRow icon="transit" title={t('home.ask')} subtitle={t('home.askHint')} href={{ pathname: '/home', params: { lat: String(from.lat), lng: String(from.lng) } }} />
        </Section>
      </Animated.View>
    );
  }

  // A picked time of day means the night of the event (from the afternoon before its end), or today.
  const anchor = Math.max(now, after - 12 * HOUR);
  const choose = (next: Moment) => {
    setMoment(next);
    if (next !== 'time') return;
    // The third part shows a time at once (an hour before the end, else in an hour); the picker opens to change it.
    const start = time ?? Math.ceil(Math.max(now, end !== undefined ? end - HOUR : now + HOUR) / STEP) * STEP;
    if (time === undefined) pickTime(pageKey, start);
    if (process.env.EXPO_OS === 'android') setDialog(true);
    else router.push({ pathname: '/home', params: { when: String(start), key: pageKey, anchor: String(anchor) } });
  };
  const moments: { value: Moment; label: string }[] = [
    { value: 'now', label: t('home.whenNow') },
    ...(end !== undefined ? [{ value: 'end' as const, label: t('home.whenEnd') }] : []),
    { value: 'time', label: time !== undefined ? formatTime(time) : t('home.whenTime') },
  ];

  const to = { lat: home.lat, lng: home.lng };
  const cityName = city?.name ?? DEFAULT_CITY_NAME;
  const a = shown?.answer;
  // The connection the row is about: the next one, the last one before the moment, or the first in the morning.
  const ride = a?.kind === 'next' ? a.next : a?.kind === 'before' ? a.last : a?.kind === 'gone' ? a.first : undefined;
  const shownId = !a ? 'loading' : `${a.kind}|${ride?.departs ?? ''}|${a.kind === 'next' ? (a.last?.departs ?? '') : ''}`;
  // Native only (the web has no reminders), and not under "Jetzt": that push would lie in the past. Without an answer
  // from the timetable none can be set; one that is on stays in reach, to turn it off.
  const remind = !compact && !!title && !!target && process.env.EXPO_OS !== 'web' && mode !== 'now' && !!shown && !!a && (a.kind !== 'down' || !!reminder);

  // For when, and where home is: one menu by the title. The pill says the moment; it is filled once it is not the default.
  const first = end !== undefined ? 'end' : 'now';
  const when = (
    <MenuPill
      label={moments.find((m) => m.value === mode)!.label}
      active={mode !== first}
      selected={[mode]}
      sections={[{ options: moments }, { options: [{ value: 'home', label: t('home.change', { name: home.short ?? home.name.split(',')[0] }) }] }]}
      onSelect={(value) => (value === 'home' ? router.push({ pathname: '/home', params: { lat: String(from.lat), lng: String(from.lng) } }) : choose(value as Moment))}
    />
  );
  // Apart, not in the JSX: the compiler skips a component with a `?:` in front of an `||`.
  const footer = [ride ? (ride.live ? t('home.live') : t('home.planned')) : null, footerCredit ? t('home.credit') : null].filter(Boolean).join(' · ');

  return (
    // It glides when a block above it comes, goes or grows; the rows an answer adds (reminder, taxi) grow it on a spring.
    <Animated.View
      layout={slide}
      // A chapter's title brings its own room: the page's gap above it, half of it below.
      style={{ gap: chapter ? space.xl : space.sm }}
      onLayout={(e) => {
        y.current = e.nativeEvent.layout.y;
      }}>
      {chapter ? <DetailChapter title={t('home.section')} accessory={when} /> : <SectionHeader title={t('home.section')} accessory={when} />}
      <View style={{ gap: space.sm }}>
      {/* Android: "Uhrzeit" opens the system's time dialog straight away. Out of the flow, so it adds no gap. */}
      {dialog && time !== undefined ? (
        <View style={{ position: 'absolute' }}>
          <DateDialog
            value={new Date(fieldValue(time))}
            mode="time"
            onPick={(d) => {
              pickTime(pageKey, fromField(anchor, d.getTime()));
              setDialog(false);
            }}
            onDismiss={() => setDialog(false)}
          />
        </View>
      ) : null}
      <Section tiles footer={footer || undefined}>
        {/* The skeleton fades into the answer, and a new answer (another moment, live times) into the old. */}
        <Swap key="answer" id={shownId}>
          <AnswerRow shown={shown} from={from} to={to} cityName={cityName} compact={compact} />
        </Swap>
        {a?.kind === 'down' ? <ListRow key="retry" icon="repeat" title={t('common.retry')} accessory={null} onPress={retry} /> : null}
        {a?.kind === 'down' ? <ListRow key="maps" accessibilityRole="link" icon="map" title={t('home.inMaps')} accessory="external" onPress={() => openTransitRoute(mapsApp(), from, to)} /> : null}
        {/* An empty Companion would still get the section's hairline, so it is only there when it can be. */}
        {remind ? <Companion key="remind" from={from} after={after} at={shown.at} title={title} target={target} home={home} answer={toHome(a)} /> : null}
        {a?.kind === 'gone' || a?.kind === 'before' || a?.kind === 'none' ? (
          <ListRow key="taxi" accessibilityRole="link" icon="taxi" title={t('home.taxi')} accessory="external" onPress={() => openNearby('Taxi', from)} />
        ) : null}
      </Section>
      </View>
    </Animated.View>
  );
}
