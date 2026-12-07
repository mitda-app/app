import { Background, Circle, HStack, Image, Rectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { aspectRatio, background, clipped, containerBackground, font, foregroundStyle, frame, lineLimit, opacity, padding, resizable, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { Card } from './core';

/** Plain values from the theme (`widgetPaint`): the widget runtime can't read it. */
export type Paint = {
  light: { bg: string; fg: string };
  dark: { bg: string; fg: string };
  deal: string;
  onDeal: string;
  onPhoto: string;
  scrim: readonly string[];
  /** Opacity of the kicker and other second-rank text. */
  quiet: number;
  pad: number;
  gap: number;
  tight: number;
  face: number;
};
/** One timeline entry: the card that applies from the entry's date on. */
export type WidgetProps = { card: Card; paint: Paint };

/**
 * The one layout of all three home-screen widgets (core.ts decides what a card says): small, medium, and the Lock
 * Screen's rectangle and line. Runs in the widget extension's isolated runtime ('widget' directive): nothing from
 * outside this function exists there.
 * A photo fills the widget under a scrim; without one (none, tinted Home Screen, Lock Screen) it is type on the
 * poster pair. System text styles only, so it follows the text size setting.
 * Small: the deal mark sits on its own line above the title, as on Android's 2×2 (beside the kicker the two need
 * about 177 pt of the 130 there are, and both were cut). Medium keeps it beside the kicker.
 * No comments, spread or `?.` inside the function: its source is stored as a string and run as it is.
 */
export const CardLayout = (props: WidgetProps, env: WidgetEnvironment) => {
  'widget';
  const c = props.card;
  const p = props.paint;
  const family = env.widgetFamily;
  const flat = env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const scheme = env.colorScheme === 'dark' ? p.dark : p.light;
  const photo = c.image && !flat ? c.image : undefined;
  const primary = { type: 'hierarchical', style: 'primary' } as const;
  const fg = flat ? primary : photo ? p.onPhoto : scheme.fg;
  const bg = flat ? 'clear' : scheme.bg;
  const quiet = p.quiet;

  if (family === 'accessoryInline') {
    return <Text modifiers={[containerBackground('clear', 'widget'), widgetURL(c.url)]}>{c.line ? `${c.title} · ${c.line}` : c.title}</Text>;
  }
  if (family === 'accessoryRectangular') {
    return (
      <HStack modifiers={[containerBackground('clear', 'widget'), widgetURL(c.url)]}>
        <VStack alignment="leading" spacing={0}>
          <Text modifiers={[font({ textStyle: 'caption2', weight: 'semibold' }), opacity(quiet), lineLimit(1)]}>{c.kicker}</Text>
          <Text modifiers={[font({ textStyle: 'headline', weight: 'bold' }), lineLimit(1)]}>{c.title}</Text>
          {c.line ? <Text modifiers={[font({ textStyle: 'caption' }), lineLimit(1)]}>{c.line}</Text> : null}
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  const medium = family === 'systemMedium';
  const badge = c.badge ? (
    <Text
      modifiers={[
        font({ textStyle: 'caption2', weight: 'bold' }),
        foregroundStyle(flat ? primary : p.onDeal),
        lineLimit(1),
        padding({ horizontal: p.gap, vertical: p.tight }),
        background(flat ? 'clear' : p.deal, shapes.capsule()),
      ]}>
      {c.badge}
    </Text>
  ) : null;
  const body = (
    <VStack alignment="leading" spacing={p.tight} modifiers={[padding({ all: p.pad })]}>
      <HStack spacing={p.gap}>
        <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(fg), opacity(quiet), lineLimit(1)]}>{c.kicker}</Text>
        <Spacer />
        {medium ? badge : null}
      </HStack>
      <Spacer />
      {medium ? null : badge}
      {c.faces && c.faces.length ? (
        <HStack spacing={-p.gap}>
          {c.faces.map((letter, i) => (
            <ZStack key={i}>
              <Circle modifiers={[foregroundStyle(flat ? { type: 'hierarchical', style: 'tertiary' } : scheme.fg), frame({ width: p.face, height: p.face })]} />
              <Text modifiers={[font({ textStyle: 'caption', weight: 'bold' }), foregroundStyle(flat ? primary : scheme.bg)]}>{letter}</Text>
            </ZStack>
          ))}
        </HStack>
      ) : null}
      <Text modifiers={[font({ textStyle: medium ? 'title3' : 'headline', weight: 'bold' }), foregroundStyle(fg), lineLimit(medium && c.rows && c.rows.length ? 1 : !medium && c.badge ? 2 : 3)]}>{c.title}</Text>
      {c.line ? <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(fg), lineLimit(1)]}>{c.line}</Text> : null}
      {medium
        ? (c.rows ?? []).map((row, i) => (
            <HStack key={i} spacing={p.gap}>
              <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(fg), lineLimit(1)]}>{row.title}</Text>
              <Spacer />
              <Text modifiers={[font({ textStyle: 'caption' }), foregroundStyle(fg), opacity(quiet), lineLimit(1)]}>{row.line}</Text>
            </HStack>
          ))
        : null}
      {photo && c.credit ? <Text modifiers={[font({ textStyle: 'caption2' }), foregroundStyle(fg), opacity(quiet), lineLimit(1)]}>{c.credit}</Text> : null}
    </VStack>
  );

  if (!photo) return <VStack modifiers={[containerBackground(bg, 'widget'), widgetURL(c.url)]}>{body}</VStack>;
  return (
    <Background modifiers={[clipped(), containerBackground(scheme.bg, 'widget'), widgetURL(c.url)]}>
      {body}
      <Background.Content>
        <ZStack>
          <Image uiImage={photo} modifiers={[resizable(), aspectRatio({ contentMode: 'fill' })]} />
          <Rectangle modifiers={[foregroundStyle({ type: 'linearGradient', colors: p.scrim as string[], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } })]} />
        </ZStack>
      </Background.Content>
    </Background>
  );
};
