import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, frame, lineLimit, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityEnvironment } from 'expo-widgets';

import type { RoundLabels, RoundLiveState } from './round-core';

/** Baked into the layout string on start (round-live.ios.ts): the widget runtime can't read i18n or the theme. */
export type RoundBaked = { t: RoundLabels; title: string; tint: { light: string; dark: string } };
/** The activity's content state: exactly what the server pushes (convex/lib/roundLive.ts `roundLivePayload`). */
export type RoundProps = RoundLiveState;
export const ROUND_BAKED_PLACEHOLDER = '__RUNDE_BAKED__';

/**
 * iOS Live Activity "Runde": Lock Screen banner and Dynamic Island for a round on the night.
 * Runs in the widget extension's isolated runtime ('widget' directive): nothing from outside this function exists
 * there, so every helper lives inside it, and the countdown is SwiftUI's own timer text.
 * Before meetAt: "Treffen in 12:03", the spot, "1 von 4 da" and the newest message. From meetAt (staleDate set by
 * the app, or the next render): "Treffpunkt jetzt" and who's here. status 'off' never shows: the server ends it.
 * Brand accent only as the key colour; the island is always black, so it gets the dark tint.
 * No comments inside the function: its source is stored as a string.
 */
export const RoundLayout = (props: RoundProps, env: LiveActivityEnvironment) => {
  'widget';
  const b = '__RUNDE_BAKED__' as unknown as RoundBaked;
  const t = b.t;
  const now = Date.now();
  const meet = env.isStale === true || now >= props.meetAt;
  const dim = env.isLuminanceReduced === true;
  const secondary = { type: 'hierarchical', style: 'secondary' } as const;
  const accent = dim ? secondary : env.colorScheme === 'dark' ? b.tint.dark : b.tint.light;
  const islandAccent = dim ? secondary : b.tint.dark;
  const spot =
    props.spot === 'bar' ? t.bar : props.spot === 'place' ? (props.spotName ? `${t.preDrink}: ${props.spotName}` : t.preDrink) : t.entrance;
  const count = t.hereOf.replace('%{n}', String(props.here.length)).replace('%{total}', String(props.total));
  const says: Record<string, string> = { onWay: t.onWay, here: t.here, late: t.late, where: t.where, cantMake: t.cantMake, home: t.home };
  const said = props.last && says[props.last.say] ? says[props.last.say].replace('%{name}', props.last.name) : '';
  const detail = meet ? (props.here.length ? props.here.join(', ') : said) : [spot, said].filter(Boolean).join(' · ');
  const symbol = meet ? 'figure.wave' : 'person.2.fill';

  const timer = (size: 'largeTitle' | 'title2' | 'headline', color: typeof accent) => (
    <Text
      timerInterval={{ lower: new Date(Math.min(now, props.meetAt)), upper: new Date(props.meetAt) }}
      countsDown
      modifiers={[font({ textStyle: size, weight: 'bold' }), monospacedDigit(), foregroundStyle(color)]}
    />
  );
  const time = (size: 'title3' | 'headline') => (
    <Text date={new Date(props.meetAt)} dateStyle="time" modifiers={[font({ textStyle: size, weight: 'semibold' }), monospacedDigit()]} />
  );
  const icon = (size: number, color: typeof accent) => <Image systemName={symbol} size={size} modifiers={[foregroundStyle(color)]} />;
  const caption = (text: string, color?: typeof accent) => (
    <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(color ?? secondary), lineLimit(1)]}>{text}</Text>
  );
  const big = (size: 'title2' | 'headline', color: typeof accent) => (
    <Text modifiers={[font({ textStyle: size, weight: 'bold' }), foregroundStyle(color)]}>{t.meetNow}</Text>
  );

  const banner = (
    <VStack alignment="leading" spacing={6} modifiers={[padding({ all: 16 })]}>
      <HStack spacing={6}>
        {icon(13, accent)}
        {caption(b.title ? `${t.name} · ${b.title}` : t.name)}
        <Spacer />
      </HStack>
      <HStack alignment="bottom">
        <VStack alignment="leading" spacing={0}>
          {caption(meet ? spot : t.meetIn)}
          {meet ? big('title2', accent) : timer('largeTitle', accent)}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={0}>
          {time('title3')}
          {caption(count)}
        </VStack>
      </HStack>
      {detail ? caption(detail) : null}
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
      <Text
        timerInterval={{ lower: new Date(Math.min(now, props.meetAt)), upper: new Date(props.meetAt) }}
        countsDown
        modifiers={[font({ textStyle: 'headline', weight: 'semibold' }), monospacedDigit(), foregroundStyle(islandAccent), frame({ maxWidth: 56 })]}
      />
    ),
    minimal: icon(14, islandAccent),
    expandedLeading: (
      <VStack alignment="leading" spacing={0} modifiers={[padding({ leading: 6 })]}>
        {caption(meet ? spot : t.meetIn)}
        {meet ? big('headline', islandAccent) : timer('title2', islandAccent)}
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={0} modifiers={[padding({ trailing: 6 })]}>
        {caption(count)}
        {time('headline')}
      </VStack>
    ),
    expandedBottom: (
      <HStack spacing={6} modifiers={[padding({ horizontal: 6 })]}>
        {caption(detail || (b.title ? `${t.name} · ${b.title}` : t.name))}
        <Spacer />
      </HStack>
    ),
  };
};
