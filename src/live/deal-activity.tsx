import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { backgroundOverlay, clipShape, font, foregroundStyle, frame, layoutPriority, lineLimit, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityEnvironment } from 'expo-widgets';

import type { DealLabels, DealLiveState } from './deal-core';

/** Baked into the layout string on start (deal-live.ios.ts): the widget runtime can't read i18n or the theme. `mark`: the tier mark's plum and the white on it. */
export type DealBaked = { t: DealLabels; title: string; tint: { light: string; dark: string }; mark: { bg: string; on: string } };
export type DealProps = DealLiveState;
export const DEAL_BAKED_PLACEHOLDER = '__DEAL_BAKED__';

/**
 * iOS Live Activity "Deal": Lock Screen banner and Dynamic Island for a secured deal (mock-up docs/design/mockups/v145-system.html, part A).
 * Built like the Runde activity (round-activity.tsx): runs in the widget extension's isolated runtime ('widget'
 * directive), so every helper lives inside it, and the countdown is SwiftUI's own timer text.
 * Secured: the Place, "Gesichert · noch" over the countdown to `until`, the tier mark with the perk. Activated (`at`):
 * "Aktiviert 21:14", the countdown of the live window, "Ausweis checken" on an alcohol deal, and the line into the app.
 * Past `until` (staleDate set by the app, or the next render) it says "Eingelöst." or "Abgelaufen." by itself.
 * Never the live code, never the sign of the night: the proof stays in the app, a tap opens it.
 * Plum only as the key colour; the island is always black, so it gets the lighter plum. Always-On: hierarchical styles.
 * No comments inside the function: its source is stored as a string.
 */
export const DealLayout = (props: DealProps, env: LiveActivityEnvironment) => {
  'widget';
  const b = '__DEAL_BAKED__' as unknown as DealBaked;
  const t = b.t;
  const now = Date.now();
  const end = props.end ?? (env.isStale === true || now >= props.until ? (props.at ? 'done' : 'expired') : undefined);
  const dim = env.isLuminanceReduced === true;
  const primary = { type: 'hierarchical', style: 'primary' } as const;
  const secondary = { type: 'hierarchical', style: 'secondary' } as const;
  const accent = dim ? secondary : env.colorScheme === 'dark' ? b.tint.dark : b.tint.light;
  const islandAccent = dim ? secondary : b.tint.dark;
  const place = props.trial ? `${b.title} · ${t.trial}` : b.title;
  const state = props.at ? `${t.activated} ${props.at}` : t.secured;
  const word = end === 'done' ? t.done : t.expired;

  const icon = (size: number, color: typeof accent) => <Image systemName="tag.fill" size={size} modifiers={[foregroundStyle(color)]} />;
  const caption = (text: string, color?: typeof accent | typeof primary) => (
    <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(color ?? secondary), lineLimit(1)]}>{text}</Text>
  );
  const title = (text: string, size: 'title2' | 'title3' | 'headline', weight: 'bold' | 'semibold') => (
    <Text modifiers={[font({ textStyle: size, weight }), lineLimit(1)]}>{text}</Text>
  );
  const timer = (size: 'largeTitle' | 'title2' | 'headline', color: typeof accent, width?: number) => (
    <Text
      timerInterval={{ lower: new Date(Math.min(now, props.until)), upper: new Date(props.until) }}
      countsDown
      modifiers={[font({ textStyle: size, weight: 'bold' }), monospacedDigit(), foregroundStyle(color), ...(width ? [frame({ maxWidth: width })] : [])]}
    />
  );
  const mark = (
    <Text
      modifiers={
        dim
          ? [font({ textStyle: 'footnote', weight: 'bold' }), foregroundStyle(secondary)]
          : [
              font({ textStyle: 'footnote', weight: 'bold' }),
              foregroundStyle(b.mark.on),
              padding({ horizontal: 6, vertical: 2 }),
              backgroundOverlay({ color: b.mark.bg }),
              clipShape('roundedRectangle', 7),
            ]
      }>
      {props.mark}
    </Text>
  );
  const perk = (
    <HStack spacing={6}>
      {mark}
      {title(props.perk, 'headline', 'semibold')}
    </HStack>
  );
  const check = (
    <HStack spacing={4}>
      <Image systemName="person.text.rectangle.fill" size={13} modifiers={[foregroundStyle(primary)]} />
      {caption(t.checkId, primary)}
    </HStack>
  );
  const head = (
    <HStack spacing={6}>
      {icon(13, accent)}
      {caption(place)}
      <Spacer />
      {props.at && !end ? caption(state) : null}
    </HStack>
  );

  const banner = end ? (
    <VStack alignment="leading" spacing={6} modifiers={[padding({ all: 16 })]}>
      {head}
      {title(word, 'title2', 'bold')}
      <HStack spacing={6}>
        {mark}
        {caption(props.perk)}
        <Spacer />
      </HStack>
    </VStack>
  ) : (
    <VStack alignment="leading" spacing={6} modifiers={[padding({ all: 16 })]}>
      {head}
      <HStack alignment="bottom">
        <VStack alignment="leading" spacing={0}>
          {caption(props.at ? t.left : `${t.secured} · ${t.left}`)}
          {timer('largeTitle', accent)}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={3} modifiers={[layoutPriority(1)]}>
          {perk}
          {props.at && props.checkId ? check : null}
        </VStack>
      </HStack>
      {props.at ? caption(t.show, primary) : null}
    </VStack>
  );

  return {
    banner,
    compactLeading: icon(14, islandAccent),
    compactTrailing: end ? undefined : timer('headline', islandAccent, 56),
    minimal: icon(14, islandAccent),
    expandedLeading: <VStack modifiers={[padding({ leading: 6 })]}>{title(place, 'headline', 'semibold')}</VStack>,
    expandedTrailing: <VStack modifiers={[padding({ trailing: 6 })]}>{perk}</VStack>,
    expandedCenter: end ? (
      title(word, 'title2', 'bold')
    ) : (
      <VStack spacing={0}>
        {title(state, 'title3', 'semibold')}
        {props.at ? caption(t.show, primary) : null}
      </VStack>
    ),
    expandedBottom: end ? undefined : (
      <HStack spacing={6} modifiers={[padding({ horizontal: 6 })]}>
        {props.at && props.checkId ? check : null}
        <Spacer />
        {caption(t.left)}
        {timer('title2', islandAccent, 76)}
        {props.at ? null : <Spacer />}
      </HStack>
    ),
  };
};
