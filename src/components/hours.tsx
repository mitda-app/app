// Opening hours of a place in words (docs/tech/DATA_MODEL.md#opening-hours). The logic is convex/lib/hours.ts.
import { useAuthToken } from '@convex-dev/auth/react';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { clock, dayRanges, hoursState, isAlways, isUnset, openFor, spans, unconfirmed, weekGroups, type Hours, type Range } from '@convex/lib/hours';
import { CLOSING_SOON_MIN } from '@convex/lib/live';
import { NO_HOURS } from '@convex/lib/report';
import { CITY_TZ, sameNight, wallClock } from '@convex/lib/time';
import { ListRow, tileIndent } from '@/components/form';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { colors, space, spring } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { weekdayName } from '@/utils/format';
import { notifiedNoHours, saveNotifiedNoHours } from '@/utils/guest';
import { openInMaps } from '@/utils/share';
import { postReport } from '@/utils/site';

/** "2" / "2:30" in German lines ("Offen bis 2 Uhr"), "2:00" in English ones. */
const time = (min: number) => (min % 60 === 0 ? t('hours.hour', { h: min / 60 }) : clock(min));
const span = (r: Range) => (r.from === 0 && r.to === 0 ? '0–24' : `${time(r.from)}–${time(r.to)}`);

/** An unanswered day in words. */
const noAnswer = (hours: Hours) => t(hours.eventsOnly ? 'hours.eventsOnly' : 'hours.unknown');

/**
 * "Offen bis 2 Uhr" · "Schließt um 2 Uhr" · "Öffnet 18 Uhr" · "Öffnet morgen 9 Uhr" / "Schon zu" (after today's hours) · "Heute geschlossen" · "Zeiten unbekannt",
 * by `now`, the caller's ticking clock (`useNow`). On a public holiday the place entered no hours for: "Zeiten können abweichen".
 * `tz`: the region's time zone, where the caller has it.
 * `day`: the card stands on another day's list (any instant of that day; tonight's is today). The line then speaks about
 * that day and names it, since "Offen bis 23" and "Öffnet morgen" are about now: "Sa. 18–1" · "Sa. zu", and
 * "Zeiten unbekannt" (which cards leave out) where that day is unanswered or a holiday nobody confirmed.
 * A place without regular hours says "Nur bei Events offen" on every day without a date of its own.
 */
export function hoursLabel(hours: Hours | null | undefined, now: number, tz = CITY_TZ, day?: number) {
  if (!hours) return t('hours.unknown');
  if (day !== undefined && !sameNight(day, now, tz)) {
    const on = wallClock(day, tz);
    const ranges = dayRanges(hours, on);
    return ranges ? `${weekdayName(on.weekday, 'short')} ${ranges.length ? ranges.map(span).join(', ') : t('hours.closed')}` : noAnswer(hours);
  }
  const w = wallClock(now, tz);
  if (unconfirmed(hours, w)) return t('hours.mayDiffer');
  const state = hoursState(hours, w);
  // In its last hour a place says when it closes, not that it is open (docs/tech/HYPE.md "Live signals").
  if (state.open) return state.until === null ? t('hours.openAlways') : t(openFor(hours, w, CLOSING_SOON_MIN) ? 'hours.openUntil' : 'tonight.closes', { time: time(state.until) });
  if (state.next?.day === 0) return t('hours.opens', { time: time(state.next.at) });
  // Open earlier today and done now: "closed today" would say it never opened.
  const minute = w.h * 60 + w.min;
  if (spans(hours, w, 1).some(([from, to]) => from >= 0 && to <= minute)) return state.next?.day === 1 ? t('hours.opensTomorrow', { time: time(state.next.at) }) : t('hours.closedNow');
  // Nobody has answered for this weekday: we don't know, so we don't say "closed". A date of its own is an answer.
  const date = `${w.y}-${String(w.m).padStart(2, '0')}-${String(w.d).padStart(2, '0')}`;
  return isUnset(hours, w.weekday - 1) && !hours.exceptions?.some((e) => e.date === date) ? noAnswer(hours) : t('hours.closedToday');
}

/** The week in one short line for a fact cell: "Di–Sa 17–1", and "…" when other days differ. Null hours: undefined. */
export function hoursShort(hours: Hours | null | undefined) {
  const [first, more] = hoursLines(hours) ?? [];
  return first && `${first}${more ? ' …' : ''}`;
}

/** The whole week, a line per stretch of days that keep the same hours: "Di.–Fr. 18–2", "Sa. 18–3". */
export function hoursLines(hours: Hours | null | undefined) {
  if (!hours) return undefined;
  if (hours.eventsOnly) return [t('hours.eventsOnly')];
  if (isAlways(hours.week)) return [t('hours.openAlways')];
  const open = weekGroups(hours).filter((g) => !g.unset && g.ranges.length > 0);
  if (open.length === 0) return [t('hours.closed')];
  return open.map((g) => `${g.from === g.to ? weekdayName(g.from + 1, 'short') : `${weekdayName(g.from + 1, 'short')}–${weekdayName(g.to + 1, 'short')}`} ${g.ranges.map(span).join(', ')}`);
}

/** Name of a weekday, 0 = Monday (convex/lib/hours.ts counts from 0). */
export const weekday = (day: number, style: 'short' | 'long' = 'short') => weekdayName(day + 1, style);

type HoursPlace = { _id: string; name: string; address: string; hours: Hours | null };

/** Looks the place up in the phone's maps app. Without hours that also sends us a missing-hours notice (docs/tech/LEGAL.md#reports). */
function useLookUp(place: HoursPlace) {
  const accessToken = useAuthToken();
  return () => {
    openInMaps(`${place.name}, ${place.address}`);
    // Once per place per device, marked before sending so fast double taps send nothing. The server also keeps one
    // open notice per place (convex/reports.ts). Failures stay quiet: the guest came for the maps app.
    if (place.hours || notifiedNoHours().includes(place._id)) return false;
    saveNotifiedNoHours(place._id);
    postReport({ kind: 'place', id: place._id, reason: NO_HOURS }, accessToken).catch(() => {});
    return true;
  };
}

/**
 * Without hours: no section for a non-answer, one row in the place's facts card that looks them up, and a thank-you once back.
 * @use The row in a place page's "Wann und wo" `Section` (through `useHoursRows`) when we don't know the place's hours: it opens the place in the maps app and tells us once, so we add them.
 * @not A place with known hours (`useHoursRows`). The open state on a card, a row or the deciding line (`hoursLabel`). A "we don't know" line: there is none.
 */
function HoursLookUpRow({ place }: { place: HoursPlace }) {
  const lookUp = useLookUp(place);
  const router = useRouter();
  // A notice went out and the maps app is in front: thank them when they're back (src/app/hours-thanks.tsx).
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!away) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setAway(false);
      router.push('/hours-thanks');
    });
    return () => sub.remove();
  }, [away, router]);
  return (
    <ListRow
      accessibilityRole="link"
      icon="time"
      title={t('hours.lookUp')}
      subtitle={t('hours.lookUpHint')}
      accessory="external"
      // Web opens maps in a tab and never leaves the foreground, so it thanks at once.
      onPress={() => lookUp() && (process.env.EXPO_OS === 'web' ? router.push('/hours-thanks') : setAway(true))}
    />
  );
}

/**
 * Today in words, "Heute 18–1": past midnight while last night still runs, that night is today. `day`: its weekday,
 * 0 = Monday. `mayDiffer`: a public holiday the place entered no hours for, so the line is the usual week's.
 */
function todayHours(hours: Hours, now: number, tz = CITY_TZ) {
  const w = wallClock(now, tz);
  const mayDiffer = unconfirmed(hours, w);
  const minute = w.h * 60 + w.min;
  const k = spans(hours, w, 1).some(([from, to]) => from < 0 && minute < to) ? -1 : 0;
  const day = (w.weekday + 6 + k) % 7;
  const date = new Date(Date.UTC(w.y, w.m - 1, w.d + k)).toISOString().slice(0, 10);
  const own = hours.exceptions?.find((e) => e.date === date)?.ranges;
  // A weekday nobody answered is not "zu".
  if (!own && isUnset(hours, day)) return { day, mayDiffer, text: t(hours.eventsOnly ? 'hours.eventsOnly' : 'hours.todayUnset') };
  if (!own && isAlways(hours.week)) return { day, mayDiffer, text: t('hours.openAlways') };
  const ranges = own ?? hours.week[day] ?? [];
  return { day, mayDiffer, text: ranges.length ? t('hours.today', { hours: ranges.map(span).join(', ') }) : t('hours.todayClosed') };
}

/**
 * The hours as rows of the place page's "Wann und wo" `Section` (owner, 2026-12-01: no whole section for them). Known
 * hours: one row with today ("Heute 18–1", with "Zeiten können abweichen" under it on a holiday) that unfolds the week under it in place, with the row to double-check in the
 * maps app and the OpenStreetMap credit for imported hours; the chevron turns on a spring. Open for events
 * only: that one line. Unknown hours: the `HoursLookUpRow`. Keyed rows for the `Section`, which fades rows in and out and glides the rest.
 */
export function useHoursRows(place: HoursPlace): ReactNode[] {
  const lookUp = useLookUp(place);
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const turn = useSharedValue(0);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 180}deg` }] }));
  const clock = useNow();
  const { hours } = place;
  if (!hours) return [<HoursLookUpRow key="hours" place={place} />];
  const today = todayHours(hours, clock);
  // No week to unfold: one line, under today's own times when there are any.
  if (hours.eventsOnly) {
    const only = t('hours.eventsOnly');
    return [<ListRow key="hours" icon="time" title={today.text} subtitle={today.text === only ? undefined : only} />];
  }
  const toggle = () => {
    setOpen(!open);
    turn.set(reduce ? (open ? 0 : 1) : withSpring(open ? 0 : 1, spring.fast));
  };
  return [
    <ListRow
      key="hours"
      icon="time"
      title={today.text}
      // A holiday nobody entered hours for: the line is the usual week's, and says so.
      subtitle={today.mayDiffer ? t('hours.mayDiffer') : undefined}
      accessibilityLabel={[t('hours.title'), today.text, today.mayDiffer && t('hours.mayDiffer')].filter(Boolean).join(', ')}
      expanded={open}
      accessory={null}
      trailing={
        <Animated.View style={chevron}>
          <Icon name="chevronDown" size="inline" color={colors.tertiaryLabel} />
        </Animated.View>
      }
      onPress={toggle}
    />,
    open ? (
      <View key="week" style={{ paddingLeft: tileIndent, paddingRight: space.lg, paddingVertical: space.md, gap: space.xs }}>
        {weekGroups(hours).map((g) => {
          // Today's line is the one that stands out.
          const now = g.from <= today.day && today.day <= g.to;
          return (
            <View key={g.from} style={{ flexDirection: 'row', gap: space.md }}>
              <ThemedText variant={now ? 'label' : 'subhead'} tone={now ? undefined : 'secondaryLabel'} style={{ flex: 1 }}>
                {g.from === g.to ? weekday(g.from) : `${weekday(g.from)} – ${weekday(g.to)}`}
              </ThemedText>
              <ThemedText variant={now ? 'label' : 'subhead'} tone={now || !g.unset ? undefined : 'secondaryLabel'} style={{ flex: 2, fontVariant: ['tabular-nums'] }}>
                {g.unset ? t('hours.noAnswer') : g.ranges.length ? g.ranges.map(span).join(', ') : t('hours.closed')}
              </ThemedText>
            </View>
          );
        })}
        {hours.source ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {t(`hours.${hours.source}`)}
          </ThemedText>
        ) : null}
      </View>
    ) : null,
    open ? <ListRow key="maps" accessibilityRole="link" icon="map" title={t('hours.checkMaps')} accessory="external" onPress={lookUp} /> : null,
  ];
}
