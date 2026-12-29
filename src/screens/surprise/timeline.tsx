import { View } from 'react-native';

import type { Mode, Why } from '@convex/lib/surprise';
import { MIN } from '@convex/lib/time';
import type { LegAnswer } from '@convex/lib/transit';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget } from '@/constants/theme';
import type { LegOptions } from '@/hooks/use-legs';
import { t } from '@/i18n';
import { formatDistance, formatTime } from '@/utils/format';
import { openRoute } from '@/utils/share';

type LatLng = { lat: number; lng: number };
/** The engine's estimate of a leg. A saved evening's leg may have no minutes (its mode was changed). */
type Estimate = { mode: Mode; minutes: number | null };

const MODES: Mode[] = ['walk', 'transit', 'car'];
const MODE_ICON = { walk: 'walk', transit: 'transit', car: 'car' } as const;

/** Where a stop is and what it is called: the place, or the event's place (events without one have no spot). */
export function spotOf(stop: { kind: 'place'; place: LatLng & { name: string } } | { kind: 'event'; event: { title: string; place: (LatLng & { name: string }) | null } }) {
  return stop.kind === 'place'
    ? { at: { lat: stop.place.lat, lng: stop.place.lng }, name: stop.place.name }
    : { at: stop.event.place ? { lat: stop.event.place.lat, lng: stop.event.place.lng } : null, name: stop.event.title };
}

/**
 * Over a stop's card: "Stopp 2 · ab 20:00" (events "um"), `until` adds " · bis 23:20" (the last stop, with the way home),
 * and under it a quiet line why this stop: the deal's end (`dealUntil`), a followed place, hype, close by.
 * `n` counts from 1. Reused by the public evening page (/a/<token>), which passes no `why`.
 */
export function StopLabel({
  n,
  kind,
  at,
  until,
  why,
  dealUntil,
  keep,
}: {
  n: number;
  kind: 'place' | 'event';
  at: number;
  until?: number;
  why?: Why | null;
  dealUntil?: number | null;
  /** "Behalten": this stop stays through "Neu mischen". */
  keep?: { on: boolean; onPress: () => void };
}) {
  const reason = why === 'deal' ? (dealUntil != null ? t('surprise.why.deal', { time: formatTime(dealUntil) }) : null) : why ? t(`surprise.why.${why}`) : null;
  const label = t(kind === 'event' ? 'surprise.stopAt' : 'surprise.stopFrom', { n, time: formatTime(at) }) +
    (until != null ? ` · ${t('evening.until', { time: formatTime(until) })}` : '');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1 }}>
        {/* A re-timed stop (./legs.ts `arrival`) cross-fades its time. */}
        <Swap id={label}>
          <ThemedText variant="label" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
            {label}
          </ThemedText>
        </Swap>
        {reason ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {reason}
          </ThemedText>
        ) : null}
      </View>
      {keep ? (
        <IconButton
          icon={keep.on ? 'kept' : 'keep'}
          variant={keep.on ? 'fill' : 'plain'}
          // Android and web: a full 48 dp target; a `sm` button's hitSlop can't reach outside this short row there (A35).
          size={process.env.EXPO_OS === 'ios' ? 'sm' : 'md'}
          color={keep.on ? colors.label : colors.secondaryLabel}
          label={t('surprise.keep', { n })}
          accessibilityState={{ checked: keep.on }}
          onPress={keep.onPress}
        />
      ) : null}
    </View>
  );
}

/** The leg's first line: how and how long. The engine's estimate while nothing is known, else the mode's name. */
function legText(mode: Mode, answer: LegAnswer | undefined, estimate: Estimate | null | undefined) {
  if (answer?.kind === 'ok') {
    const min = answer.minutes;
    const far = answer.meters ? ` · ${formatDistance(answer.meters)}` : '';
    if (mode === 'walk') return min <= 1 ? t('surprise.leg.near') : t('surprise.leg.walk', { min }) + far;
    if (mode === 'car') return t('surprise.leg.car', { min }) + far;
    const line = answer.lines.join(', ');
    if (!line) return t('surprise.leg.transitPlain', { min });
    return answer.stop ? t('surprise.leg.transit', { line, stop: answer.stop, min }) : t('surprise.leg.transitNoStop', { line, min });
  }
  if (answer?.kind === 'none') return t('surprise.leg.none');
  return estimate && estimate.mode === mode && estimate.minutes != null
    ? t(`surprise.legAbout.${mode}`, { min: Math.round(estimate.minutes) })
    : t(`surprise.legMode.${mode}`);
}

const NODE = touchTarget - space.md; // the rail's node; the line runs through its middle
// Android's M3 segments have no room for "Bus & Bahn 10 Min." on one line: there the minutes go in a caption under each segment.
const minutesBelow = process.env.EXPO_OS !== 'ios';

/**
 * Between two stop cards: how to get from the one to the next, as a stop on a rail (the mode's icon in the node).
 * First line how and how long, second line leave → arrive with the buffer, or how late an event is reached, or that the
 * next place moves to the arrival (`moved`, see ./legs.ts `arrival`). Tapping the text opens the route in the maps app.
 * `onMode` set = segmented walk / Bus & Bahn / Auto with each one's minutes (omit it on a read-only page).
 */
export function LegRow({
  mode,
  options,
  arriveBy,
  late,
  moved,
  estimate,
  from,
  to,
  onMode,
}: {
  mode: Mode;
  options: LegOptions | undefined;
  /** The next stop's planned time. */
  arriveBy: number;
  /** Minutes an event is reached late on this mode (0 = on time). */
  late: number;
  /** The next place's new start when this leg arrives after its planned time. */
  moved?: { n: number; at: number };
  estimate?: Estimate | null;
  from: LatLng | null;
  to: LatLng | null;
  onMode?: (mode: Mode) => void;
}) {
  const answer = options?.[mode];
  const text = legText(mode, answer, estimate);
  const ok = answer?.kind === 'ok' ? answer : null;
  const buffer = ok ? Math.floor((arriveBy - ok.arrives) / MIN) : 0;
  const status = !ok
    ? null
    : late > 0
      ? t('surprise.leg.late', { min: late })
      : moved
        ? t('surprise.leg.moved', { n: moved.n, time: formatTime(moved.at) })
        : buffer >= 5
          ? t('surprise.leg.buffer', { min: buffer })
          : null;
  const times = ok ? [t('surprise.leg.times', { leave: formatTime(ok.leaves), arrive: formatTime(ok.arrives) }), status].filter(Boolean).join(' · ') : null;
  const route = from && to ? () => openRoute(from, to, mode) : undefined;
  const choices = MODES.map((m) => {
    const a = options?.[m];
    const label = t(`surprise.legMode.${m}`);
    return { value: m, label: a?.kind === 'ok' && !minutesBelow ? t('surprise.leg.option', { mode: label, min: a.minutes }) : a?.kind === 'none' && !minutesBelow ? `${label} –` : label };
  });
  const warn = late > 0;
  // Read at render, not at module load: the colour follows a light/dark switch (A3).
  const railLine = { width: 2, flex: 1, minHeight: space.sm, backgroundColor: colors.separator } as const;
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      {/* The rail: a line through the node, from the card above to the card below. */}
      <View style={{ width: NODE, alignItems: 'center' }}>
        <View style={railLine} />
        <View style={{ width: NODE, height: NODE, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill }}>
          <Swap id={warn ? 'warning' : mode}>
            <Icon name={warn ? 'warning' : MODE_ICON[mode]} size="inline" color={warn ? colors.destructive : colors.label} />
          </Swap>
        </View>
        <View style={railLine} />
      </View>
      <View style={{ flex: 1, gap: space.sm, paddingVertical: space.sm, justifyContent: 'center' }}>
        <Touchable
          disabled={!route}
          onPress={route}
          accessibilityRole="link"
          accessibilityLabel={[text, times, t('surprise.leg.route')].filter(Boolean).join('. ')}
          style={{ minHeight: touchTarget, justifyContent: 'center' }}>
          <Swap id={text}>
            <ThemedText variant="subhead" style={{ fontVariant: ['tabular-nums'] }}>
              {text}
            </ThemedText>
          </Swap>
          {times ? (
            <Swap id={times}>
              <ThemedText variant="caption" tone={warn ? 'destructive' : 'secondaryLabel'} style={{ fontVariant: ['tabular-nums'] }}>
                {times}
              </ThemedText>
            </Swap>
          ) : null}
        </Touchable>
        {onMode ? (
          <View style={{ gap: space.xs }}>
            <Segmented options={choices} value={mode} onChange={(m) => m !== mode && onMode(m)} />
            {minutesBelow ? (
              // Each mode's minutes under its segment; a mode without a connection says nothing (the line above says why).
              <View style={{ flexDirection: 'row' }}>
                {MODES.map((m) => {
                  const a = options?.[m];
                  return (
                    <ThemedText
                      key={m}
                      variant="caption"
                      tone="secondaryLabel"
                      accessibilityLabel={a?.kind === 'ok' ? t('surprise.leg.option', { mode: t(`surprise.legMode.${m}`), min: a.minutes }) : undefined}
                      style={{ flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                      {a?.kind === 'ok' ? t('surprise.leg.minutes', { min: a.minutes }) : ' '}
                    </ThemedText>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
