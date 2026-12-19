import { Circle, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  aspectRatio,
  font,
  foregroundStyle,
  frame,
  layoutPriority,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  opacity,
  padding,
  resizable,
} from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityEnvironment } from 'expo-widgets';

import type { livePaint } from '@/constants/theme';

import type { RoundLabels, RoundLiveState } from './round-core';

/**
 * Baked into the layout string on start (round-live.ios.ts): the widget runtime can't read i18n or the theme.
 * `p`: the live surfaces' plain values (`livePaint`). `faces`: the app's pictures for people as files the extension
 * can read, in `AvatarStack`'s order (empty until the widgets copied them once: then the count stands alone).
 */
export type RoundBaked = { t: RoundLabels; title: string; p: typeof livePaint; faces: string[] };
/** The activity's content state: exactly what the server pushes (convex/lib/roundLive.ts `roundLivePayload`). */
export type RoundProps = RoundLiveState;
export const ROUND_BAKED_PLACEHOLDER = '__RUNDE_BAKED__';

/**
 * iOS Live Activity "Runde": Lock Screen banner and Dynamic Island for a round on the night (mock-up
 * docs/design/mockups/live-rework.html). Runs in the widget extension's isolated runtime ('widget' directive): nothing
 * from outside this function exists there, so every helper lives inside it, and the countdown is the system's own.
 * One answer is big, in the display font; the people are the progress: who said "Bin da" as their pictures.
 * - Before meetAt: "Treffen in 12:03", the time and the spot, the pictures with "3 von 5 da", the newest message.
 * - From meetAt (staleDate, or the next render): the banner floods flamingo, "Treffpunkt jetzt."
 * - Everyone here: "Alle da." status 'off' never shows: the server ends it.
 * Picked is ink (flamingo in dark and on the island), never blue. Always-On: no flood, hierarchical styles.
 * No comments inside the function: its source is stored as a string.
 */
export const RoundLayout = (props: RoundProps, env: LiveActivityEnvironment) => {
  'widget';
  const b = '__RUNDE_BAKED__' as unknown as RoundBaked;
  const t = b.t;
  const p = b.p;
  const now = Date.now();
  const all = props.total > 0 && props.here.length >= props.total;
  const meet = all || env.isStale === true || now >= props.meetAt;
  const dim = env.isLuminanceReduced === true;
  const flood = meet && !dim;
  const primary = { type: 'hierarchical', style: 'primary' } as const;
  const secondary = { type: 'hierarchical', style: 'secondary' } as const;
  type Paint = string | typeof primary | typeof secondary;
  const strong: Paint = flood ? p.round.on : primary;
  const quiet: Paint = flood ? p.round.on : secondary;
  const quietDim = flood ? 0.7 : 1;
  const accent: Paint = dim ? secondary : flood || env.colorScheme !== 'dark' ? p.round.on : p.round.bg;
  const islandAccent: Paint = dim ? secondary : p.round.bg;
  const spot =
    props.spot === 'bar' ? t.bar : props.spot === 'place' ? (props.spotName ? `${t.preDrink}: ${props.spotName}` : t.preDrink) : t.entrance;
  const count = t.hereOf.replace('%{n}', String(props.here.length)).replace('%{total}', String(props.total));
  const says: Record<string, string> = { onWay: t.onWay, here: t.here, late: t.late, where: t.where, cantMake: t.cantMake, home: t.home };
  const said = props.last && says[props.last.say] ? says[props.last.say].replace('%{name}', props.last.name) : '';
  const word = all ? t.allHere : `${t.meetNow}.`;
  const symbol = meet ? 'figure.wave' : 'person.2.fill';
  const faceOf = (name: string) => b.faces[[...name.trim()].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % b.faces.length];

  const icon = (size: number, color: Paint) => <Image systemName={symbol} size={size} modifiers={[foregroundStyle(color)]} />;
  const cap = (text: string, color: Paint = quiet, fade = quietDim) => (
    <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(color), opacity(color === quiet ? fade : 1), lineLimit(1)]}>{text}</Text>
  );
  const say = (text: string, color: Paint, size = 22) => (
    <Text modifiers={[font({ family: p.font, size, textStyle: 'title2', weight: 'heavy' }), foregroundStyle(color), lineLimit(1), minimumScaleFactor(0.7)]}>{text}</Text>
  );
  const timer = (size: number, color: Paint, width?: number) => (
    <Text
      timerInterval={{ lower: new Date(Math.min(now, props.meetAt)), upper: new Date(props.meetAt) }}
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
  const time = (size: 'title3' | 'headline' | 'caption', color: Paint = strong) => (
    <Text date={new Date(props.meetAt)} dateStyle="time" modifiers={[font({ textStyle: size, weight: size === 'caption' ? 'semibold' : 'bold' }), monospacedDigit(), foregroundStyle(color)]} />
  );
  const faces = (d: number) =>
    b.faces.length && props.here.length ? (
      <HStack spacing={-d * p.overlap}>
        {props.here.slice(0, 5).map((name, i) => (
          <ZStack key={i}>
            <Circle modifiers={[foregroundStyle(p.bubble), frame({ width: d, height: d })]} />
            <Image uiImage={faceOf(name)} modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ width: d * 0.8, height: d * 0.8 })]} />
          </ZStack>
        ))}
      </HStack>
    ) : null;
  const head = (
    <HStack spacing={6}>
      {icon(13, accent)}
      {cap(b.title ? `${t.name} · ${b.title}` : t.name)}
      <Spacer />
      {meet ? time('caption', quiet) : null}
    </HStack>
  );

  const banner = meet ? (
    <VStack alignment="leading" spacing={7} modifiers={[padding({ all: 16 }), activityBackgroundTint(flood ? p.round.bg : null)]}>
      {head}
      {say(word, strong)}
      <HStack spacing={6}>
        {faces(24)}
        {cap(all ? spot : `${count} · ${spot}`, strong)}
        <Spacer />
      </HStack>
    </VStack>
  ) : (
    <VStack alignment="leading" spacing={7} modifiers={[padding({ all: 16 }), activityBackgroundTint(null)]}>
      {head}
      <HStack alignment="bottom">
        <VStack alignment="leading" spacing={0}>
          {cap(t.meetIn)}
          {timer(34, accent)}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={0} modifiers={[layoutPriority(-1)]}>
          {time('title3')}
          {cap(spot)}
        </VStack>
      </HStack>
      <HStack spacing={6}>
        {faces(24)}
        {cap(count, primary)}
        <Spacer />
        {said ? cap(said) : null}
      </HStack>
    </VStack>
  );

  return {
    banner,
    compactLeading: icon(14, islandAccent),
    compactTrailing: meet ? (
      <Text modifiers={[font({ textStyle: 'headline', weight: 'semibold' }), monospacedDigit(), foregroundStyle(islandAccent)]}>
        {`${props.here.length}/${props.total}`}
      </Text>
    ) : (
      timer(16, islandAccent, 56)
    ),
    minimal: icon(14, islandAccent),
    expandedLeading: (
      <VStack alignment="leading" spacing={0} modifiers={[padding({ leading: 6 })]}>
        {cap(meet ? spot : t.meetIn, secondary, 1)}
        {meet ? say(word, islandAccent, 18) : timer(26, islandAccent)}
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={0} modifiers={[padding({ trailing: 6 })]}>
        {meet ? null : cap(spot, secondary, 1)}
        {time('headline', primary)}
      </VStack>
    ),
    expandedBottom: (
      <HStack spacing={6} modifiers={[padding({ horizontal: 6 })]}>
        {faces(22)}
        {cap(count, primary)}
        <Spacer />
        {said ? cap(said, secondary, 1) : null}
      </HStack>
    ),
  };
};
