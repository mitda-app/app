// Opening hours of a place in words (docs/tech/DATA_MODEL.md#opening-hours). The logic is convex/lib/hours.ts.
import { useAuthToken } from '@convex-dev/auth/react';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { clock, hoursState, isUnset, openFor, spans, weekGroups, type Hours, type Range } from '@convex/lib/hours';
import { CLOSING_SOON_MIN } from '@convex/lib/live';
import { NO_HOURS } from '@convex/lib/report';
import { CITY_TZ, wallClock } from '@convex/lib/time';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { slide } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { weekdayName } from '@/utils/format';
import { notifiedNoHours, saveNotifiedNoHours } from '@/utils/guest';
import { openInMaps } from '@/utils/share';
import { postReport } from '@/utils/site';

/** "2" / "2:30" in German lines ("Offen bis 2"), "2:00" in English ones. */
const time = (min: number) => (min % 60 === 0 ? t('hours.hour', { h: min / 60 }) : clock(min));
const span = (r: Range) => (r.from === 0 && r.to === 0 ? '0–24' : `${time(r.from)}–${time(r.to)}`);

/** "Offen bis 2" · "Schließt um 2" · "Öffnet 18 Uhr" · "Öffnet morgen 9 Uhr" / "Schon zu" (after today's hours) · "Heute geschlossen" · "Zeiten unbekannt", by the clock of the moment it is drawn. */
export function hoursLabel(hours: Hours | null | undefined, now = Date.now()) {
  if (!hours) return t('hours.unknown');
  const w = wallClock(now, CITY_TZ);
  const state = hoursState(hours, w);
  // In its last hour a place says when it closes, not that it is open (docs/tech/HYPE.md "Live signals").
  if (state.open) return state.until === null ? t('hours.openAlways') : t(openFor(hours, w, CLOSING_SOON_MIN) ? 'hours.openUntil' : 'tonight.closes', { time: time(state.until) });
  if (state.next?.day === 0) return t('hours.opens', { time: time(state.next.at) });
  // Open earlier today and done now: "closed today" would say it never opened.
  const minute = w.h * 60 + w.min;
  if (spans(hours, w, 1).some(([from, to]) => from >= 0 && to <= minute)) return state.next?.day === 1 ? t('hours.opensTomorrow', { time: time(state.next.at) }) : t('hours.closedNow');
  // Nobody has answered for this weekday: we don't know, so we don't say "closed". A date of its own is an answer.
  const date = `${w.y}-${String(w.m).padStart(2, '0')}-${String(w.d).padStart(2, '0')}`;
  return isUnset(hours, w.weekday - 1) && !hours.exceptions?.some((e) => e.date === date) ? t('hours.unknown') : t('hours.closedToday');
}

/** The week in one short line for a fact cell: "Di – Sa 17–1", and "…" when other days differ. Null hours: undefined. */
export function hoursShort(hours: Hours | null | undefined) {
  if (!hours) return undefined;
  const open = weekGroups(hours).filter((g) => !g.unset && g.ranges.length > 0);
  if (open.length === 0) return t('hours.closed');
  const [g] = open;
  const days = g.from === g.to ? weekdayName(g.from + 1, 'short') : `${weekdayName(g.from + 1, 'short')} – ${weekdayName(g.to + 1, 'short')}`;
  return `${days} ${g.ranges.map(span).join(', ')}${open.length > 1 ? ' …' : ''}`;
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
 * @use The row in a place page's facts `Section` when we don't know the place's hours: it opens the place in the maps app and tells us once, so we add them.
 * @not A place with known hours (`HoursSection`). The open state on a card, a row or the deciding line (`hoursLabel`). A "we don't know" line: there is none.
 */
export function HoursLookUpRow({ place }: { place: HoursPlace }) {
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
 * The place page's "Öffnungszeiten" when we know them: the week in as few lines as it takes, a row that looks the place
 * up in the maps app (hours change; that is where people double-check), and the OpenStreetMap credit for imported hours.
 * @use A place page's "Öffnungszeiten" when the hours are known: the week in a card, a row to double-check in the maps app, the OpenStreetMap credit.
 * @not "Offen bis 2" on a card, a row or the deciding line (`hoursLabel`). Unknown hours: it renders nothing then, and the facts card gets `HoursLookUpRow`. A week table built in a screen.
 */
export function HoursSection({ place }: { place: HoursPlace }) {
  const lookUp = useLookUp(place);
  const { hours } = place;
  if (!hours) return null;
  return (
    // It glides when a block above it comes, goes or grows.
    <Animated.View layout={slide} style={{ gap: space.sm }}>
      <SectionHeader title={t('hours.title')} />
      <Section footer={hours.source === 'osm' ? t('hours.osm') : undefined}>
        <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs }}>
          {weekGroups(hours).map((g) => (
            <View key={g.from} style={{ flexDirection: 'row', gap: space.md }}>
              <ThemedText tone="secondaryLabel" style={{ flex: 1 }}>
                {g.from === g.to ? weekday(g.from) : `${weekday(g.from)} – ${weekday(g.to)}`}
              </ThemedText>
              {/* A weekday nobody answered is not "zu". */}
              <ThemedText tone={g.unset ? 'secondaryLabel' : undefined} style={{ flex: 2, fontVariant: ['tabular-nums'] }}>
                {g.unset ? t('hours.noAnswer') : g.ranges.length ? g.ranges.map(span).join(', ') : t('hours.closed')}
              </ThemedText>
            </View>
          ))}
        </View>
        <ListRow accessibilityRole="link" icon="map" title={t('hours.checkMaps')} accessory="external" onPress={lookUp} />
      </Section>
    </Animated.View>
  );
}
