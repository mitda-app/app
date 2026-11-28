import { View } from 'react-native';

import type { Mode, Why } from '@convex/lib/surprise';
import type { LegAnswer } from '@convex/lib/transit';
import { Icon } from '@/components/icon';
import { MenuPill } from '@/components/menu-pill';
import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';
import { openRoute } from '@/utils/share';

type LatLng = { lat: number; lng: number };
/** The engine's estimate of a leg. A saved evening's leg may have no minutes (its mode was changed). */
type Estimate = { mode: Mode; minutes: number | null };

export const MODES: Mode[] = ['walk', 'transit', 'car'];
// shortcut: no walk/car icons in the theme's map yet (src/constants/theme.ts `icons`); add `walk` (figure.walk / directions_walk) and use it here.
const MODE_ICON = { walk: 'solo', transit: 'transit', car: 'taxi' } as const;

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
}: {
  n: number;
  kind: 'place' | 'event';
  at: number;
  until?: number;
  why?: Why | null;
  dealUntil?: number | null;
}) {
  const reason = why === 'deal' ? (dealUntil != null ? t('surprise.why.deal', { time: formatTime(dealUntil) }) : null) : why ? t(`surprise.why.${why}`) : null;
  return (
    <View>
      <ThemedText variant="label" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
        {t(kind === 'event' ? 'surprise.stopAt' : 'surprise.stopFrom', { n, time: formatTime(at) })}
        {until != null ? ` · ${t('evening.until', { time: formatTime(until) })}` : null}
      </ThemedText>
      {reason ? (
        <ThemedText variant="caption" tone="secondaryLabel">
          {reason}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** The leg's text: the live answer, else the engine's estimate (only in its own mode, with minutes), else the mode's name. */
function legText(mode: Mode, answer: LegAnswer | undefined, estimate: Estimate | null | undefined) {
  if (answer?.kind === 'ok') {
    const time = formatTime(answer.leaves);
    const min = answer.minutes;
    if (mode === 'walk') return t('surprise.leg.walk', { min, time });
    if (mode === 'car') return t('surprise.leg.car', { min });
    const line = answer.lines.join(', ');
    if (!line) return t('surprise.leg.transitPlain', { time, min });
    return answer.stop ? t('surprise.leg.transit', { line, stop: answer.stop, time, min }) : t('surprise.leg.transitNoStop', { line, time, min });
  }
  if (answer?.kind === 'none') return t('surprise.leg.none', { other: t(`surprise.legOther.${otherMode(mode)}`) });
  return estimate && estimate.mode === mode && estimate.minutes != null
    ? t(`surprise.legAbout.${mode}`, { min: Math.round(estimate.minutes) })
    : t(`surprise.legMode.${mode}`);
}

/** What to try when a mode has no connection: walking, or from walking the tram. */
const otherMode = (mode: Mode): Mode => (mode === 'walk' ? 'transit' : 'walk');

/**
 * Between two stop cards: how to get from the one to the next. Mode icon + the live answer (`useLegs`, undefined while
 * it loads) or the engine's `estimate`; tapping it opens the route in the maps app. "Keine Verbindung" makes the tap
 * switch to another mode instead. `onMode` set = a pill to switch walk / ÖPNV / Auto (omit it on a read-only page).
 * A new text swaps in place, the row keeps its place.
 */
export function LegRow({
  mode,
  answer,
  estimate,
  from,
  to,
  toName,
  onMode,
}: {
  mode: Mode;
  answer: LegAnswer | undefined;
  estimate?: Estimate | null;
  from: LatLng | null;
  to: LatLng | null;
  toName: string;
  onMode?: (mode: Mode) => void;
}) {
  const text = legText(mode, answer, estimate);
  const none = answer?.kind === 'none' && !!onMode;
  const route = from && to ? () => openRoute(from, to, mode, toName) : undefined;
  const press = none ? () => onMode(otherMode(mode)) : route;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget }}>
      <Touchable
        row
        disabled={!press}
        onPress={press}
        accessibilityRole={none ? 'button' : 'link'}
        accessibilityLabel={none ? text : `${text}. ${t('surprise.leg.route')}`}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget }}>
        <Swap id={mode}>
          <Icon name={MODE_ICON[mode]} size="inline" color={colors.secondaryLabel} />
        </Swap>
        <Swap id={text} style={{ flex: 1 }}>
          <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
            {text}
          </ThemedText>
        </Swap>
      </Touchable>
      {onMode ? (
        <MenuPill
          label={t(`surprise.legMode.${mode}`)}
          active={false}
          sections={[{ title: t('surprise.leg.how'), options: MODES.map((m) => ({ value: m, label: t(`surprise.legMode.${m}`) })) }]}
          selected={[mode]}
          onSelect={(m) => m !== mode && onMode(m as Mode)}
        />
      ) : null}
    </View>
  );
}
