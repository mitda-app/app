import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, frame, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityEnvironment } from 'expo-widgets';

import type { HeimwegState, Labels } from './heimweg-core';

/** Baked into the layout string on start (heimweg.ios.ts): the widget runtime can't read i18n or the theme. */
export type Baked = { t: Labels; title: string; tint: { light: string; dark: string } };
/** The activity's content state: exactly what the server pushes. `title` is optional (push-to-start). */
export type HeimwegProps = HeimwegState & { title?: string };
export const BAKED_PLACEHOLDER = '__HEIMWEG_BAKED__';

/**
 * iOS Live Activity "Heimweg": Lock Screen banner and Dynamic Island.
 * Runs in the widget extension's isolated runtime ('widget' directive): nothing from outside this function
 * exists there, so every helper lives inside it, and the countdown is SwiftUI's own timer text.
 * Before leaveAt: "Los in 12:03" to leaving. From leaveAt (staleDate, so no push needed): "Jetzt los · Fährt in"
 * to the departure. gone: "Heute nichts mehr" and the first morning time, no countdown.
 * Brand accent only as the key colour (BRAND.md: blue = action); the island is always black, so it gets the dark tint.
 * No comments inside the function: its source is stored as a string.
 */
export const HeimwegLayout = (props: HeimwegProps, env: LiveActivityEnvironment) => {
  'widget';
  const b = '__HEIMWEG_BAKED__' as unknown as Baked;
  const t = b.t;
  const now = Date.now();
  const gone = props.status === 'gone';
  const go = !gone && (env.isStale === true || now >= props.leaveAt);
  const target = go ? props.departs : props.leaveAt;
  const dim = env.isLuminanceReduced === true;
  const secondary = { type: 'hierarchical', style: 'secondary' } as const;
  const accent = dim ? secondary : env.colorScheme === 'dark' ? b.tint.dark : b.tint.light;
  const islandAccent = dim ? secondary : b.tint.dark;
  const label = go ? `${t.leaveNow} · ${t.departsIn}` : t.leaveIn;
  const detail = [props.lines, t.walk.replace('%{min}', String(props.walkMin))].join(' · ');
  const title = props.title || b.title;

  const timer = (size: 'largeTitle' | 'title2' | 'headline', color: typeof accent) => (
    <Text
      timerInterval={{ lower: new Date(Math.min(now, target)), upper: new Date(target) }}
      countsDown
      modifiers={[font({ textStyle: size, weight: 'bold' }), monospacedDigit(), foregroundStyle(color)]}
    />
  );
  const time = (size: 'title3' | 'headline') => (
    <Text date={new Date(props.departs)} dateStyle="time" modifiers={[font({ textStyle: size, weight: 'semibold' }), monospacedDigit()]} />
  );
  const icon = (name: 'tram.fill' | 'moon.zzz.fill' | 'dot.radiowaves.left.and.right' | 'arrow.triangle.2.circlepath', size: number, color: typeof accent) => (
    <Image systemName={name} size={size} modifiers={[foregroundStyle(color)]} />
  );
  const caption = (text: string, color?: typeof accent) => (
    <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(color ?? secondary)]}>{text}</Text>
  );
  const marker = props.live ? (
    <HStack spacing={3}>
      {icon('dot.radiowaves.left.and.right', 10, secondary)}
      {caption(t.live)}
    </HStack>
  ) : null;
  const header = props.status === 'changed' ? (
    <HStack spacing={4}>
      {icon('arrow.triangle.2.circlepath', 11, accent)}
      {caption(t.changed, accent)}
    </HStack>
  ) : (
    caption(title ? `${t.name} · ${title}` : t.name)
  );

  const banner = (
    <VStack alignment="leading" spacing={6} modifiers={[padding({ all: 16 })]}>
      <HStack spacing={6}>
        {icon(gone ? 'moon.zzz.fill' : 'tram.fill', 13, accent)}
        {header}
        <Spacer />
        {marker}
      </HStack>
      <HStack alignment="bottom">
        <VStack alignment="leading" spacing={0}>
          {gone ? null : caption(label)}
          {gone ? (
            <Text modifiers={[font({ textStyle: 'title2', weight: 'bold' })]}>{t.gone}</Text>
          ) : (
            timer('largeTitle', accent)
          )}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={0}>
          {gone ? caption(t.firstMorning) : null}
          {time('title3')}
          {caption(`${t.from} ${props.stop}`)}
        </VStack>
      </HStack>
      {gone ? null : caption(detail)}
    </VStack>
  );

  return {
    banner,
    compactLeading: icon(gone ? 'moon.zzz.fill' : 'tram.fill', 14, islandAccent),
    compactTrailing: gone ? (
      time('headline')
    ) : (
      <Text
        timerInterval={{ lower: new Date(Math.min(now, target)), upper: new Date(target) }}
        countsDown
        modifiers={[font({ textStyle: 'headline', weight: 'semibold' }), monospacedDigit(), foregroundStyle(islandAccent), frame({ maxWidth: 56 })]}
      />
    ),
    minimal: icon(gone ? 'moon.zzz.fill' : 'tram.fill', 14, islandAccent),
    expandedLeading: (
      <VStack alignment="leading" spacing={0} modifiers={[padding({ leading: 6 })]}>
        {caption(gone ? t.name : label)}
        {gone ? <Text modifiers={[font({ textStyle: 'headline', weight: 'bold' })]}>{t.gone}</Text> : timer('title2', islandAccent)}
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={0} modifiers={[padding({ trailing: 6 })]}>
        {caption(gone ? t.firstMorning : `${t.from} ${props.stop}`)}
        {time('headline')}
      </VStack>
    ),
    expandedBottom: (
      <HStack spacing={6} modifiers={[padding({ horizontal: 6 })]}>
        {props.status === 'changed' ? caption(t.changed, islandAccent) : caption(gone ? `${t.from} ${props.stop}` : detail)}
        <Spacer />
        {marker}
      </HStack>
    ),
  };
};
