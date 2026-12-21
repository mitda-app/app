// What Akquise's list, pane and sheets share: a row's words, the Place's link, the progress line.
import { useEffect } from 'react';
import { View, type ColorValue } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { BadgeSpec } from '@/components/form';
import { colors, radius, space, spring, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { formatAgo } from '@/utils/format';
import { publicUrl } from '@/utils/share';

import { badgeOf, type OutreachPlace } from './outreach-model';
import { dots } from './panes';

const o = (key: string, options?: Record<string, unknown>) => t(`manage.outreach.${key}`, options);

/** The Place's own page (docs/tech/OUTREACH.md): its path, and its address as it is written on a card. */
export const claimPath = (code: string) => `/claim/${code}`;
export const shownLink = (code: string) => publicUrl(claimPath(code)).replace(/^https?:\/\//, '');

/** The one badge of a Place: in its row, and in the head of its pane. */
export function stageBadge(place: Pick<OutreachPlace, 'stage' | 'due'>): BadgeSpec {
  const { key, tone } = badgeOf(place);
  return { label: o(`badge.${key}`), tone };
}

/** What happened last, on one line: "Karte · vor 6 Tagen · nicht geöffnet", "Ja von Jonas Kramer · vor 2 Tagen". */
export function lastLine(p: OutreachPlace, now: number) {
  const when = (at: number | null) => (at ? formatAgo(at, now) : null);
  if (p.stage === 'account') return o('last.account');
  if (p.stage === 'yes') return dots(p.signer ? o('last.yes', { name: p.signer }) : o('last.yesPlain'), when(p.answeredAt));
  if (p.stage === 'no') return dots(o('last.no'), when(p.answeredAt));
  if (p.stage === 'asked') return dots(p.channel && o(`way.${p.channel}`), when(p.askedAt), o(p.openedAt ? 'last.opened' : 'last.unopened'));
  return dots(o('events', { count: p.events }), o('last.untouched'));
}

/**
 * A thin line that fills: how many Places have said yes, and a step of the sheet. It runs out to its value on
 * `spring.slow` (as the plan's `Track` does) and glides to each new one. Reduce Motion: it is simply there.
 */
export function Meter({ value, label, color, thick }: { value: number; /** Read out with the value; leave out when a sentence beside it says the same. */ label?: string; /** Default: ink. */ color?: ColorValue; thick?: boolean }) {
  const brand = useBrand();
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withSpring(Math.min(1, Math.max(0, value)), spring.slow));
  }, [fill, value]);
  const run = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label}
      accessibilityValue={label ? { min: 0, max: 100, now: Math.round(value * 100) } : undefined}
      style={{ height: thick ? space.sm : space.xs, borderRadius: radius.full, backgroundColor: colors.fill, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: radius.full, backgroundColor: color ?? brand.selected }, run]} />
    </View>
  );
}

/** The sheet's two steps as two lines; the second fills when the way is picked. */
export function Steps({ step }: { step: 0 | 1 }) {
  return (
    <View accessible accessibilityLabel={o('sheet.step', { n: step + 1 })} style={{ flexDirection: 'row', gap: space.xs }}>
      {[1, step].map((value, i) => (
        <View key={i} style={{ flex: 1 }}>
          <Meter value={value} />
        </View>
      ))}
    </View>
  );
}
