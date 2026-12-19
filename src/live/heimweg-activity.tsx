import { HStack, Image, ProgressView, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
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
  strikethrough,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityEnvironment } from 'expo-widgets';

import type { livePaint } from '@/constants/theme';

import type { HeimwegState, Labels } from './heimweg-core';

/**
 * Baked into the layout string on start (heimweg.ios.ts): the widget runtime can't read i18n or the theme.
 * `p`: the live surfaces' plain values (`livePaint`); where the extension does not carry its display font, the
 * system's heavy type shows.
 */
export type Baked = { t: Labels; title: string; tint: { light: string; dark: string }; p: typeof livePaint };
/** The activity's content state: exactly what the server pushes. `title` is optional (push-to-start). */
export type HeimwegProps = HeimwegState & { title?: string };
export const BAKED_PLACEHOLDER = '__HEIMWEG_BAKED__';

/**
 * iOS Live Activity "Heimweg": Lock Screen banner and Dynamic Island (mock-up docs/design/mockups/live-rework.html).
 * Runs in the widget extension's isolated runtime ('widget' directive): nothing from outside this function
 * exists there, so every helper lives inside it, and countdown, bar and ring are the system's own (no pushes).
 * One answer is big, in the display font; the rest is one step quieter.
 * - Before leaveAt: "Los in 12:03", the departure and its stop, a bar that fills over the last hour before leaving.
 * - From leaveAt (staleDate, so no push needed): the banner floods blue, "Jetzt los." and the countdown to the
 *   departure; the bar is the walk.
 * - `changed`: an orange "Neue Verbindung" head, the old time struck before the new one. `final`: "Letzte heute".
 * - `gone`: "Heute nichts mehr." and the first morning time. After the departure (the end push): "Komm gut heim."
 * Always-On: no flood, hierarchical styles. The island is always black, so it gets the dark tint.
 * No comments inside the function: its source is stored as a string.
 */
export const HeimwegLayout = (props: HeimwegProps, env: LiveActivityEnvironment) => {
  'widget';
  const b = '__HEIMWEG_BAKED__' as unknown as Baked;
  const t = b.t;
  const now = Date.now();
  const p = b.p;
  const HOUR = 3600000;
  const gone = props.status === 'gone';
  const over = !gone && now >= props.departs;
  const go = !gone && !over && (env.isStale === true || now >= props.leaveAt);
  const changed = props.status === 'changed' && !over;
  const target = go ? props.departs : props.leaveAt;
  const from = go ? props.leaveAt : props.leaveAt - HOUR;
  const dim = env.isLuminanceReduced === true;
  const flood = go && !dim;
  const primary = { type: 'hierarchical', style: 'primary' } as const;
  const secondary = { type: 'hierarchical', style: 'secondary' } as const;
  type Paint = string | typeof primary | typeof secondary;
  const strong: Paint = flood ? p.heimweg.on : primary;
  const quiet: Paint = flood ? p.heimweg.on : secondary;
  const quietDim = flood ? 0.8 : 1;
  const accent: Paint = dim ? secondary : flood ? p.heimweg.on : env.colorScheme === 'dark' ? b.tint.dark : b.tint.light;
  const islandAccent: Paint = dim ? secondary : b.tint.dark;
  const islandStrong: Paint = dim ? secondary : go ? p.onIsland : b.tint.dark;
  const warn: Paint = dim ? secondary : env.colorScheme === 'dark' ? p.warn.dark : p.warn.light;
  const title = props.title || b.title;
  const walk = props.walkMin > 0 ? t.walk.replace('%{min}', String(props.walkMin)) : '';
  const walkTo = props.walkMin > 0 ? t.walkTo.replace('%{min}', String(props.walkMin)).replace('%{stop}', props.stop) : `${t.from} ${props.stop}`;
  const symbol = gone ? 'moon.zzz.fill' : go ? 'figure.walk' : 'tram.fill';

  const icon = (name: 'tram.fill' | 'figure.walk' | 'moon.zzz.fill' | 'dot.radiowaves.left.and.right' | 'arrow.triangle.2.circlepath' | 'car.fill', size: number, color: Paint) => (
    <Image systemName={name} size={size} modifiers={[foregroundStyle(color)]} />
  );
  const cap = (text: string, color: Paint = quiet, fade = quietDim) => (
    <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(color), opacity(color === quiet ? fade : 1), lineLimit(1)]}>{text}</Text>
  );
  const say = (text: string, color: Paint, size = 22) => (
    <Text modifiers={[font({ family: p.font, size, textStyle: 'title2', weight: 'heavy' }), foregroundStyle(color), lineLimit(1), minimumScaleFactor(0.7)]}>{text}</Text>
  );
  const timer = (size: number, color: Paint, width?: number) => (
    <Text
      timerInterval={{ lower: new Date(Math.min(now, target)), upper: new Date(target) }}
      countsDown
      modifiers={[
        font({ family: p.font, size, textStyle: size > 30 ? 'largeTitle' : 'title2', weight: 'heavy' }),
        monospacedDigit(),
        foregroundStyle(color),
        lineLimit(1),
        ...(width ? [frame({ maxWidth: width })] : []),
      ]}
    />
  );
  const time = (ms: number, size: 'title3' | 'headline' | 'caption', color: Paint = strong) => (
    <Text date={new Date(ms)} dateStyle="time" modifiers={[font({ textStyle: size, weight: size === 'caption' ? 'semibold' : 'bold' }), monospacedDigit(), foregroundStyle(color)]} />
  );
  const was = (color: Paint) =>
    changed && props.was ? (
      <Text
        date={new Date(props.was)}
        dateStyle="time"
        modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), monospacedDigit(), foregroundStyle(color), strikethrough({ isActive: true, pattern: 'solid' })]}
      />
    ) : null;
  const departure = (size: 'title3' | 'headline', color: Paint, mark: Paint) => (
    <HStack spacing={4}>
      {was(mark)}
      {time(props.departs, size, color)}
      {props.live ? icon('dot.radiowaves.left.and.right', 10, mark) : null}
    </HStack>
  );
  const pills = (on: Paint, ground: string) => (
    <HStack spacing={3}>
      {props.lines.split(' › ').map((line, i) => (
        <HStack key={i} spacing={3}>
          {i > 0 ? cap('›') : null}
          <Text
            modifiers={[
              font({ textStyle: 'caption', weight: 'bold' }),
              foregroundStyle(on),
              lineLimit(1),
              padding({ horizontal: 6, vertical: 2 }),
              ...(dim ? [] : [backgroundOverlay({ color: ground }), clipShape('roundedRectangle', 6)]),
            ]}>
            {line}
          </Text>
        </HStack>
      ))}
    </HStack>
  );
  const bar = (color: Paint) => (
    <ProgressView
      timerInterval={{ lower: new Date(Math.min(from, target)), upper: new Date(target) }}
      countsDown={false}
      modifiers={[progressViewStyle('linear'), tint(color), labelsHidden()]}
    />
  );
  const head = (
    <HStack spacing={6}>
      {changed ? icon('arrow.triangle.2.circlepath', 12, warn) : icon(symbol, 13, accent)}
      {changed ? cap(t.changed, warn) : cap(title ? `${t.name} · ${title}` : t.name)}
      <Spacer />
      {go ? (
        <HStack spacing={4}>
          {cap(t.departure)}
          {time(props.departs, 'caption', quiet)}
        </HStack>
      ) : props.final && !gone && !over ? (
        cap(t.final)
      ) : null}
    </HStack>
  );
  const foot = (text: string, ground: string) => (
    <HStack spacing={6}>
      {pills(strong, ground)}
      {text ? cap(`· ${text}`) : null}
      <Spacer />
    </HStack>
  );
  const pillGround = flood ? p.pillOnFlood : p.pill;

  const banner = gone ? (
    <VStack alignment="leading" spacing={7} modifiers={[padding({ all: 16 }), activityBackgroundTint(null)]}>
      {head}
      {say(`${t.gone}.`, primary)}
      <HStack spacing={4}>
        {cap(t.firstMorning)}
        {time(props.departs, 'caption', primary)}
        {cap(`${t.from} ${props.stop}`)}
        <Spacer />
      </HStack>
      <HStack spacing={5}>
        {icon('car.fill', 11, accent)}
        {cap(t.taxi, accent)}
        <Spacer />
      </HStack>
    </VStack>
  ) : over ? (
    <VStack alignment="leading" spacing={7} modifiers={[padding({ all: 16 }), activityBackgroundTint(null)]}>
      {head}
      {say(t.arrive, primary)}
      <HStack spacing={6}>
        {pills(primary, pillGround)}
        {time(props.departs, 'caption', secondary)}
        {cap(`${t.from} ${props.stop}`)}
        <Spacer />
      </HStack>
    </VStack>
  ) : (
    <VStack alignment="leading" spacing={7} modifiers={[padding({ all: 16 }), activityBackgroundTint(flood ? p.heimweg.bg : null)]}>
      {head}
      <HStack alignment="bottom">
        {go ? (
          say(`${t.leaveNow}.`, strong, 24)
        ) : (
          <VStack alignment="leading" spacing={0}>
            {cap(t.leaveIn)}
            {timer(34, accent)}
          </VStack>
        )}
        <Spacer />
        {go ? (
          <VStack alignment="trailing" spacing={0}>
            {cap(t.departsIn)}
            {timer(26, strong)}
          </VStack>
        ) : (
          <VStack alignment="trailing" spacing={0} modifiers={[layoutPriority(-1)]}>
            {departure('title3', strong, quiet)}
            {cap(`${t.from} ${props.stop}`)}
          </VStack>
        )}
      </HStack>
      {bar(accent)}
      {foot(go ? walkTo : walk, pillGround)}
    </VStack>
  );

  return {
    banner,
    compactLeading: icon(symbol, 14, islandStrong),
    compactTrailing: gone || over ? time(props.departs, 'headline', islandAccent) : timer(16, islandStrong, 56),
    minimal:
      gone || over ? (
        icon(symbol, 14, islandAccent)
      ) : (
        <ZStack>
          <ProgressView
            timerInterval={{ lower: new Date(Math.min(from, target)), upper: new Date(target) }}
            countsDown={false}
            modifiers={[progressViewStyle('circular'), tint(islandStrong), labelsHidden(), frame({ width: 22, height: 22 })]}
          />
          {icon(symbol, 10, islandStrong)}
        </ZStack>
      ),
    expandedLeading: (
      <VStack alignment="leading" spacing={0} modifiers={[padding({ leading: 6 })]}>
        {gone ? cap(t.name, secondary, 1) : over || go ? null : cap(t.leaveIn, secondary, 1)}
        {gone ? say(`${t.gone}.`, primary, 17) : over ? say(t.arrive, primary, 18) : go ? say(`${t.leaveNow}.`, islandAccent, 20) : timer(26, islandAccent)}
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={0} modifiers={[padding({ trailing: 6 })]}>
        {cap(gone ? t.firstMorning : go ? t.departsIn : t.departure, secondary, 1)}
        {go ? timer(22, p.onIsland) : departure('headline', primary, secondary)}
      </VStack>
    ),
    expandedBottom:
      gone || over ? (
        <HStack spacing={6} modifiers={[padding({ horizontal: 6 })]}>
          {cap(`${t.from} ${props.stop}`, secondary, 1)}
          <Spacer />
        </HStack>
      ) : (
        <VStack alignment="leading" spacing={6} modifiers={[padding({ horizontal: 6 })]}>
          {bar(islandStrong)}
          <HStack spacing={6}>
            {pills(primary, p.pill)}
            {cap(`· ${walkTo}`, secondary, 1)}
            <Spacer />
            {changed ? cap(t.changed, dim ? secondary : p.warn.dark) : props.final ? cap(t.final, secondary, 1) : null}
          </HStack>
        </VStack>
      ),
  };
};
