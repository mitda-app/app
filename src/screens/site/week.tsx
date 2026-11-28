// The picture for "Ihr Dienstag ist leer. Unsere Gruppen haben Zeit." (the start page's venue band, the venue page's
// hero). An illustration, not a chart: no axis, no numbers, nothing measured. CSS-driven, so the server's HTML plays it.
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, brandSurface, radius, site, siteMotion as sm, sitePoster, siteShell, space } from '@/constants/theme';
import { i18n } from '@/i18n';

import { Css, m } from './motion';

const w = siteShell.week;
// People per evening, Monday to Sunday: the weekend is full. Tuesday's are the group that arrives.
const WEEK = [1, 5, 2, 2, 5, 6, 3];
const TUESDAY = 1;
const group = Array.from({ length: WEEK[TUESDAY] }, (_, i) => i);
// The venue page's hero puts text and picture side by side from this width on (venues.tsx: the two flex-bases, their
// gap, the band's padding). There the picture is on screen when the page loads, so the group arrives by the clock.
const beside = site.wide + site.column + space.xxl + 2 * space.lg;

const CSS = `
@keyframes mitda-week-in{from{opacity:0;transform:translateY(-${w.drop}px) scale(${w.from})}}
@supports (animation-timeline:view()){
[data-m=week],[data-m=week-hero]{view-timeline:--mitda-week block}
[data-m=week-dot]{animation:mitda-week-in ${sm.pop} both;animation-timeline:--mitda-week}
${group.map((d) => `[data-m=week-dot][data-d="${d}"]{animation-range:cover ${w.range.from + d * w.range.step}% cover ${w.range.from + d * w.range.step + w.range.span}%;animation-range:entry calc(100% + ${d * w.gap}px) entry calc(100% + ${d * w.gap + w.span}px)}`).join('')}
}
@media (min-width:${beside}px){
[data-m=week-hero] [data-m=week-dot]{animation:mitda-week-in ${sm.enter}ms ${sm.pop} both}
${group.map((d) => `[data-m=week-hero] [data-m=week-dot][data-d="${d}"]{animation-delay:${w.wait + d * w.beat}ms}`).join('')}
}
`;

/**
 * A venue's week as seven columns with the weekend full and Tuesday empty; a group arrives in Tuesday, one after
 * another, as the picture scrolls into view. On ink. `hero`: at the top of a page, where a wide window shows it at
 * once: there the group arrives by itself after the headline. Reduce Motion (and browsers without scroll timelines):
 * the group is simply there.
 */
export function EmptyTuesday({ hero }: { hero?: boolean }) {
  const day = new Intl.DateTimeFormat(i18n.locale, { weekday: 'short', timeZone: 'UTC' });
  return (
    <View
      {...m(hero ? 'week-hero' : 'week')}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ flexDirection: 'row', gap: space.sm, width: '100%', maxWidth: WEEK.length * w.dot + (WEEK.length - 1) * space.sm, alignSelf: 'center' }}>
      <Css css={CSS} />
      {WEEK.map((count, i) => {
        const empty = i === TUESDAY;
        return (
          <View key={i} style={{ flex: 1, gap: space.sm }}>
            <View
              style={{
                padding: space.xxs,
                gap: space.xxs,
                borderRadius: radius.full,
                borderWidth: space.xxs,
                // The empty evening is an outline waiting to be filled; the others are quiet shapes.
                borderStyle: empty ? 'dashed' : 'solid',
                borderColor: empty ? brandSurface.onInk : 'transparent',
                backgroundColor: empty ? undefined : sitePoster.night.fill,
              }}>
              {Array.from({ length: w.rows }, (_, slot) => {
                // Slots run top to bottom; people stand from the floor up, and the first to arrive stands at the bottom.
                const nth = w.rows - 1 - slot;
                return (
                  <View key={slot} {...(empty && nth < count ? m('week-dot', nth) : null)} style={{ aspectRatio: 1, borderRadius: radius.full, backgroundColor: nth < count ? brandSurface.onInk : undefined, opacity: empty ? 1 : w.quiet }} />
                );
              })}
            </View>
            {/* 2024-01-01 was a Monday. */}
            <ThemedText variant="captionStrong" numberOfLines={1} style={[brandBodyBold, { textAlign: 'center', color: empty ? brandSurface.onInk : brandSurface.onInkMuted, opacity: empty ? 1 : w.label }]}>
              {day.format(Date.UTC(2024, 0, 1 + i))}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}
