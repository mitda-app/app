import { HStack, Image, ProgressView, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  background,
  backgroundOverlay,
  clipShape,
  font,
  foregroundStyle,
  frame,
  labelsHidden,
  layoutPriority,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  opacity,
  padding,
  progressViewStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityEnvironment } from 'expo-widgets';

import type { livePaint } from '@/constants/theme';

import type { DealLabels, DealLiveState } from './deal-core';

/**
 * Baked into the layout string on start (deal-live.ios.ts): the widget runtime can't read i18n or the theme.
 * `tint`: plum as text (the lighter one in dark and on the island). `p`: the live surfaces' plain values (`livePaint`).
 */
export type DealBaked = { t: DealLabels; title: string; tint: { light: string; dark: string }; p: typeof livePaint };
export type DealProps = DealLiveState;
export const DEAL_BAKED_PLACEHOLDER = '__DEAL_BAKED__';

/**
 * iOS Live Activity "Deal": Lock Screen banner and Dynamic Island for a secured deal (mock-up
 * docs/design/mockups/live-rework.html). Runs in the widget extension's isolated runtime ('widget' directive), so
 * every helper lives inside it, and countdown, bar and ring are the system's own.
 * One answer is big, in the display font; the deal itself is the app's own parts: the tier mark and the card's hem.
 * - Secured: the Place, "Gesichert · noch" over the countdown to `until`, the circle timer, the plum hem with the
 *   mark, the perk and "Am Tresen aktivieren".
 * - Activated (`at`): the banner floods plum, as the app does. "Am Tresen zeigen.", "Ausweis checken" on an alcohol
 *   deal, a bar that drains, the mark with the perk and what is left.
 * - Past `until` (staleDate set by the app, or the next render) it says "Eingelöst." or "Abgelaufen." by itself.
 * Never the live code, never the sign of the night: the proof stays in the app, a tap opens it.
 * Always-On: no flood, no fills, hierarchical styles. The island is always black, so it gets the lighter plum.
 * No comments inside the function: its source is stored as a string.
 */
export const DealLayout = (props: DealProps, env: LiveActivityEnvironment) => {
  'widget';
  const b = '__DEAL_BAKED__' as unknown as DealBaked;
  const t = b.t;
  const p = b.p;
  const now = Date.now();
  const end = props.end ?? (env.isStale === true || now >= props.until ? (props.at ? 'done' : 'expired') : undefined);
  const live = !!props.at && !end;
  const dim = env.isLuminanceReduced === true;
  const flood = live && !dim;
  const from = Math.min(props.from ?? props.until - 900000, props.until);
  const primary = { type: 'hierarchical', style: 'primary' } as const;
  const secondary = { type: 'hierarchical', style: 'secondary' } as const;
  type Paint = string | typeof primary | typeof secondary;
  const strong: Paint = flood ? p.deal.on : primary;
  const quiet: Paint = flood ? p.deal.on : secondary;
  const quietDim = flood ? 0.82 : 1;
  const accent: Paint = dim ? secondary : flood ? p.deal.on : env.colorScheme === 'dark' ? b.tint.dark : b.tint.light;
  const islandAccent: Paint = dim ? secondary : b.tint.dark;
  const place = props.trial ? `${b.title} · ${t.trial}` : b.title;
  const word = end === 'done' ? t.done : t.expired;

  const icon = (size: number, color: Paint) => <Image systemName="tag.fill" size={size} modifiers={[foregroundStyle(color)]} />;
  const cap = (text: string, color: Paint = quiet, fade = quietDim) => (
    <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(color), opacity(color === quiet ? fade : 1), lineLimit(1)]}>{text}</Text>
  );
  const say = (text: string, color: Paint, size = 22) => (
    <Text modifiers={[font({ family: p.font, size, textStyle: 'title2', weight: 'heavy' }), foregroundStyle(color), lineLimit(1), minimumScaleFactor(0.7)]}>{text}</Text>
  );
  const timer = (size: number, color: Paint, width?: number) => (
    <Text
      timerInterval={{ lower: new Date(Math.min(now, props.until)), upper: new Date(props.until) }}
      countsDown
      modifiers={[
        font({ family: p.font, size, textStyle: size > 30 ? 'largeTitle' : size > 15 ? 'title2' : 'caption', weight: 'heavy' }),
        monospacedDigit(),
        foregroundStyle(color),
        lineLimit(1),
        ...(width ? [frame({ maxWidth: width })] : []),
      ]}
    />
  );
  const mark = (ground: string, on: string) => (
    <Text
      modifiers={
        dim
          ? [font({ family: p.font, size: 11, textStyle: 'footnote', weight: 'heavy' }), foregroundStyle(secondary)]
          : [
              font({ family: p.font, size: 11, textStyle: 'footnote', weight: 'heavy' }),
              foregroundStyle(on),
              padding({ horizontal: 6, vertical: 3 }),
              backgroundOverlay({ color: ground }),
              clipShape('roundedRectangle', 7),
            ]
      }>
      {props.mark}
    </Text>
  );
  const ring = (d: number, glyph: number, color: Paint) => (
    <ZStack>
      <ProgressView
        timerInterval={{ lower: new Date(from), upper: new Date(props.until) }}
        countsDown
        modifiers={[progressViewStyle('circular'), tint(color), labelsHidden(), frame({ width: d, height: d })]}
      />
      {icon(glyph, color)}
    </ZStack>
  );
  const bar = (color: Paint) => (
    <ProgressView timerInterval={{ lower: new Date(from), upper: new Date(props.until) }} countsDown modifiers={[progressViewStyle('linear'), tint(color), labelsHidden()]} />
  );
  const check = (color: Paint) => (
    <HStack spacing={4}>
      <Image systemName="person.text.rectangle.fill" size={13} modifiers={[foregroundStyle(color)]} />
      {cap(t.checkId, color)}
    </HStack>
  );
  const head = (
    <HStack spacing={6}>
      {icon(13, accent)}
      {cap(live ? `${place} · ${t.activated} ${props.at}` : place)}
      <Spacer />
    </HStack>
  );
  const hem = (right: string) => (
    <HStack spacing={7} modifiers={[padding({ horizontal: 16, vertical: 8 }), ...(dim ? [] : [background(p.deal.bg)])]}>
      {mark(p.deal.on, p.deal.bg)}
      <Text modifiers={[font({ textStyle: 'footnote', weight: 'semibold' }), foregroundStyle(dim ? secondary : p.deal.on), lineLimit(1)]}>{props.perk}</Text>
      <Spacer />
      {right ? cap(right, dim ? secondary : p.deal.on, 0.85) : null}
    </HStack>
  );

  const banner = live ? (
    <VStack alignment="leading" spacing={7} modifiers={[padding({ all: 16 }), activityBackgroundTint(flood ? p.deal.bg : null)]}>
      {head}
      {say(t.showSay, strong)}
      {props.checkId ? check(strong) : null}
      {bar(accent)}
      <HStack spacing={6}>
        {mark(p.deal.on, p.deal.bg)}
        {cap(props.perk, strong)}
        <Spacer />
        {cap(t.left)}
        {timer(13, strong)}
      </HStack>
    </VStack>
  ) : (
    <VStack alignment="leading" spacing={0} modifiers={[activityBackgroundTint(null)]}>
      <VStack alignment="leading" spacing={7} modifiers={[padding({ top: 16, horizontal: 16, bottom: 12 })]}>
        {head}
        {end ? (
          say(word, primary)
        ) : (
          <HStack alignment="center">
            <VStack alignment="leading" spacing={0}>
              {cap(`${t.secured} · ${t.left}`)}
              {timer(34, accent)}
            </VStack>
            <Spacer />
            {ring(46, 18, accent)}
          </HStack>
        )}
      </VStack>
      {hem(end ? '' : t.activate)}
    </VStack>
  );

  return {
    banner,
    compactLeading: end ? icon(14, islandAccent) : ring(22, 10, islandAccent),
    compactTrailing: end ? undefined : timer(16, islandAccent, 56),
    minimal: end ? icon(14, islandAccent) : ring(22, 10, islandAccent),
    expandedLeading: (
      <VStack alignment="leading" spacing={0} modifiers={[padding({ leading: 6 })]}>
        {cap(place, secondary, 1)}
        {end ? say(word, primary, 18) : live ? say(t.showSay, islandAccent, 17) : timer(26, islandAccent)}
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={0} modifiers={[padding({ trailing: 6 }), layoutPriority(-1)]}>
        {end ? null : cap(live ? t.left : t.secured, secondary, 1)}
        {end ? null : live ? timer(22, p.onIsland) : ring(30, 13, islandAccent)}
      </VStack>
    ),
    expandedBottom: (
      <VStack alignment="leading" spacing={6} modifiers={[padding({ horizontal: 6 })]}>
        {end ? null : bar(islandAccent)}
        <HStack spacing={6}>
          {mark(p.deal.bg, p.deal.on)}
          {cap(props.perk, primary)}
          <Spacer />
          {live && props.checkId ? check(primary) : end || live ? null : cap(t.activate, secondary, 1)}
        </HStack>
      </VStack>
    ),
  };
};
