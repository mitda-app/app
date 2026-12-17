import { Background, Circle, HStack, Image, Rectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { aspectRatio, background, clipped, clipShape, containerBackground, fixedSize, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, offset, opacity, padding, resizable, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { widgetPaint } from '@/constants/theme';

import type { Card } from './core';

/** Plain values from the theme (`widgetPaint`): the widget runtime can't read it. */
export type Paint = typeof widgetPaint;
/** One timeline entry: the card that applies from the entry's date on. */
export type WidgetProps = { card: Card; paint: Paint };

/**
 * The layout of all three home-screen widgets, in the app's own parts (core.ts decides what a card says): small,
 * medium, and the Lock Screen's rectangle and line. Runs in the widget extension's isolated runtime ('widget'
 * directive): nothing from outside this function exists there.
 * Ground: a photo full-bleed under the scrim; without one the entry's brand art (the category's colour, circle and
 * mark) or the poster pair. On the tinted Home Screen and the Lock Screen it is type only, in the system's styles.
 * Parts, top to bottom: people's pictures or the card's mark, the small label, the big figure (under a label, else
 * above the last line), the title, time and place as on a card, one line with its icon, and the deal's hem at the foot.
 * Medium: Heute Abend puts the lead in a pane beside the next two; a `tile` card shows its photo beside the text with
 * who is coming on it; Crew lists a row per person.
 * System text styles only (the display font is not in the widget extension), so it follows the text size setting.
 * No comments, spread or `?.` inside the function: its source is stored as a string and run as it is.
 */
export const CardLayout = (props: WidgetProps, env: WidgetEnvironment) => {
  'widget';
  const c = props.card;
  const p = props.paint;
  const family = env.widgetFamily;
  const flat = env.widgetRenderingMode === 'accented' || env.widgetRenderingMode === 'vibrant';
  const scheme = env.colorScheme === 'dark' ? p.dark : p.light;
  const primary = { type: 'hierarchical', style: 'primary' } as const;
  const head = c.title ? c.title : [c.big, c.bigNote].filter(Boolean).join(' ');
  const when = c.big && !c.bigNote ? [c.label, c.big].filter(Boolean).join(' ') : c.time;
  const sub = [when, c.where ? c.where : c.line].filter(Boolean).join(' · ');

  if (family === 'accessoryInline') {
    return <Text modifiers={[containerBackground('clear', 'widget'), widgetURL(c.url)]}>{sub ? `${head} · ${sub}` : head}</Text>;
  }
  if (family === 'accessoryRectangular') {
    return (
      <HStack modifiers={[containerBackground('clear', 'widget'), widgetURL(c.url)]}>
        <VStack alignment="leading" spacing={0}>
          <Text modifiers={[font({ textStyle: 'headline', weight: 'bold' }), lineLimit(1)]}>{head}</Text>
          {sub ? <Text modifiers={[font({ textStyle: 'caption' }), lineLimit(2)]}>{sub}</Text> : null}
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  const medium = family === 'systemMedium';
  const rows = medium && c.rows && c.rows.length ? c.rows : undefined;
  const people = medium && c.people && c.people.length ? c.people : undefined;
  const photo = c.image && !c.tile && !flat ? c.image : undefined;
  const tile = c.image && c.tile && medium && !flat ? c.image : undefined;
  const art = c.art && !photo && !flat ? c.art : undefined;
  const ground = flat ? 'clear' : scheme.bg;
  const on = flat ? primary : scheme.fg;
  const fg = flat ? primary : photo ? p.onPhoto : art ? art.on : scheme.fg;
  const leadGround = art ? art.bg : ground;
  const quiet = p.quiet;

  const icon = (name: string, size: number, color: typeof fg, dim: number) => <Image systemName={name as never} size={size} modifiers={[foregroundStyle(color), opacity(dim)]} />;
  const faces = (list: string[], more: number | undefined, d: number, ring: string, fill: string, color: typeof fg) =>
    flat || !(list.length || more) ? null : (
      <HStack spacing={-(d * p.overlap + 2 * p.ring)}>
        {list.map((uri, i) => (
          <ZStack key={i}>
            <Circle modifiers={[foregroundStyle(ring), frame({ width: d + 2 * p.ring, height: d + 2 * p.ring })]} />
            <Circle modifiers={[foregroundStyle(fill), frame({ width: d, height: d })]} />
            <Image uiImage={uri} modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ width: d * 0.8, height: d * 0.8 })]} />
          </ZStack>
        ))}
        {more ? (
          <ZStack>
            <Circle modifiers={[foregroundStyle(ring), frame({ width: d + 2 * p.ring, height: d + 2 * p.ring })]} />
            <Circle modifiers={[foregroundStyle(fill), frame({ width: d, height: d })]} />
            <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(color), lineLimit(1)]}>{`+${more}`}</Text>
          </ZStack>
        ) : null}
      </HStack>
    );
  const figure = c.big ? (
    <HStack alignment="firstTextBaseline" spacing={p.gap}>
      <Text modifiers={[font({ textStyle: 'largeTitle', weight: 'black' }), monospacedDigit(), foregroundStyle(fg), lineLimit(1), minimumScaleFactor(0.6)]}>{c.big}</Text>
      {c.bigNote ? <Text modifiers={[font({ textStyle: 'subheadline', weight: 'bold' }), foregroundStyle(fg), lineLimit(1)]}>{c.bigNote}</Text> : null}
    </HStack>
  ) : null;
  const hem = c.deal ? (
    <HStack spacing={p.tight * 2} modifiers={[padding({ horizontal: p.pad, vertical: p.gap - p.tight }), background(flat ? 'clear' : p.deal)]}>
      {icon('tag.fill', p.icon - 2, flat ? primary : p.onDeal, 1)}
      <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(flat ? primary : p.onDeal), lineLimit(1)]}>{c.deal.label}</Text>
      <Spacer />
      {c.deal.size ? <Text modifiers={[font({ textStyle: 'footnote', weight: 'heavy' }), monospacedDigit(), foregroundStyle(flat ? primary : p.onDeal), lineLimit(1), fixedSize()]}>{c.deal.size}</Text> : null}
    </HStack>
  ) : null;
  const meta = (time: string | undefined, where: string | undefined, color: typeof fg, dim: number) =>
    time || where ? (
      <HStack alignment="firstTextBaseline" spacing={p.gap - p.tight}>
        {time ? <Text modifiers={[font({ textStyle: 'footnote', weight: 'heavy' }), monospacedDigit(), foregroundStyle(color), lineLimit(1), fixedSize()]}>{time}</Text> : null}
        {where ? <Text modifiers={[font({ textStyle: 'caption', weight: 'medium' }), foregroundStyle(color), opacity(dim), lineLimit(1)]}>{where}</Text> : null}
        <Spacer />
      </HStack>
    ) : null;
  const text = (
    <VStack alignment="leading" spacing={p.tight} modifiers={[padding({ all: p.pad })]}>
      <HStack alignment="top" spacing={p.gap}>
        {c.faces && !c.tile ? faces(c.faces, c.facesMore, c.faces.length === 1 && !c.facesMore ? p.face.lg : p.face.md, leadGround as string, art ? p.artBubble : scheme.bubble, fg) : !c.label && c.mark ? icon(c.mark, p.mark, fg, c.quiet ? quiet : 1) : null}
        <Spacer />
        {photo && c.credit ? (
          <Text modifiers={[font({ textStyle: 'caption2' }), foregroundStyle(p.onPhoto), lineLimit(1), padding({ horizontal: p.gap - p.tight, vertical: p.tight / 2 }), background(p.credit, shapes.capsule())]}>{c.credit}</Text>
        ) : null}
      </HStack>
      {c.label ? (
        <HStack spacing={p.tight * 2}>
          {c.labelIcon ? icon(c.labelIcon, p.icon - 2, fg, quiet) : null}
          <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(fg), opacity(quiet), lineLimit(1)]}>{c.label}</Text>
        </HStack>
      ) : null}
      {c.label ? figure : null}
      <Spacer />
      {c.label ? null : figure}
      {c.title ? <Text modifiers={[font({ textStyle: 'headline', weight: 'bold' }), foregroundStyle(fg), opacity(c.quiet ? quiet : 1), lineLimit(2)]}>{c.title}</Text> : null}
      {meta(c.time, c.where, fg, 1)}
      {c.line ? (
        <HStack spacing={p.tight * 2}>
          {c.lineIcon ? icon(c.lineIcon, p.icon - 2, fg, quiet) : null}
          <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(fg), opacity(quiet), lineLimit(1)]}>{c.line}</Text>
        </HStack>
      ) : null}
      {(c.more ? c.more : []).map((line, i) => (
        <Text key={i} modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(fg), lineLimit(1)]}>
          {line}
        </Text>
      ))}
    </VStack>
  );
  const lead = (
    <VStack alignment="leading" spacing={0}>
      {text}
      {hem}
    </VStack>
  );
  const behind = photo ? (
    <ZStack>
      <Image uiImage={photo} modifiers={[resizable(), aspectRatio({ contentMode: 'fill' })]} />
      <Rectangle modifiers={[foregroundStyle({ type: 'linearGradient', colors: p.scrim as unknown as string[], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } })]} />
    </ZStack>
  ) : art ? (
    <ZStack>
      <Rectangle modifiers={[foregroundStyle(art.bg)]} />
      <Circle modifiers={[foregroundStyle(art.shape), frame({ width: p.pane * 0.76, height: p.pane * 0.76 }), offset({ x: p.pane * 0.36, y: -p.pane * 0.38 })]} />
      <Circle modifiers={[foregroundStyle(art.on), frame({ width: p.pane * 0.11, height: p.pane * 0.11 }), offset({ x: p.pane * 0.28, y: -p.pane * 0.04 })]} />
    </ZStack>
  ) : (
    <Rectangle modifiers={[foregroundStyle(ground)]} />
  );

  if (people) {
    return (
      <VStack alignment="leading" spacing={p.gap - p.tight} modifiers={[padding({ all: p.pad }), containerBackground(ground, 'widget'), widgetURL(c.url)]}>
        <HStack spacing={p.tight * 2}>
          {c.labelIcon ? icon(c.labelIcon, p.icon - 2, on, quiet) : null}
          <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(on), opacity(quiet), lineLimit(1)]}>{head}</Text>
          <Spacer />
        </HStack>
        {people.map((row, i) => (
          <HStack key={i} spacing={p.gap}>
            {faces(row.faces, undefined, p.face.sm, ground as string, scheme.bubble, on)}
            <Text modifiers={[font({ textStyle: 'subheadline', weight: 'bold' }), foregroundStyle(on), lineLimit(1)]}>{row.name}</Text>
            <Spacer />
            <Text modifiers={[font({ textStyle: 'caption' }), foregroundStyle(on), opacity(quiet), lineLimit(1)]}>{row.line}</Text>
          </HStack>
        ))}
        <Spacer />
      </VStack>
    );
  }
  if (rows) {
    return (
      <HStack spacing={0} modifiers={[containerBackground(ground, 'widget'), widgetURL(c.url)]}>
        <Background modifiers={[frame({ width: p.pane }), clipped()]}>
          {lead}
          <Background.Content>{behind}</Background.Content>
        </Background>
        <VStack alignment="leading" spacing={p.gap} modifiers={[padding({ all: p.pad - p.tight })]}>
          {c.rowsLabel ? <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(on), opacity(quiet), lineLimit(1)]}>{c.rowsLabel}</Text> : null}
          {rows.map((row, i) => (
            <VStack key={i} alignment="leading" spacing={0}>
              <HStack spacing={p.gap - p.tight}>
                <Text modifiers={[font({ textStyle: 'subheadline', weight: 'bold' }), foregroundStyle(on), lineLimit(1)]}>{row.title}</Text>
                {row.deal && !flat ? (
                  <Text modifiers={[font({ textStyle: 'caption2', weight: 'heavy' }), monospacedDigit(), foregroundStyle(p.onDeal), lineLimit(1), fixedSize(), padding({ horizontal: p.tight * 2, vertical: p.tight / 2 }), background(p.deal, shapes.capsule())]}>{row.deal}</Text>
                ) : null}
                <Spacer />
              </HStack>
              {meta(row.time, row.where, on, quiet)}
            </VStack>
          ))}
          <Spacer />
        </VStack>
      </HStack>
    );
  }
  if (tile || (medium && c.tile && c.faces && c.faces.length)) {
    return (
      <HStack spacing={0} modifiers={[containerBackground(ground, 'widget'), widgetURL(c.url)]}>
        {text}
        {tile ? (
          <Background modifiers={[frame({ width: p.tile.width }), clipShape('roundedRectangle', p.tile.radius), padding({ all: p.gap + p.tight })]}>
            <VStack alignment="leading" modifiers={[padding({ all: p.gap })]}>
              <Spacer />
              <HStack>
                {faces(c.faces ? c.faces : [], c.facesMore, p.face.md, p.onPhoto, scheme.bg, scheme.fg)}
                <Spacer />
              </HStack>
            </VStack>
            <Background.Content>
              <Image uiImage={tile} modifiers={[resizable(), aspectRatio({ contentMode: 'fill' })]} />
            </Background.Content>
          </Background>
        ) : (
          <VStack modifiers={[padding({ all: p.pad })]}>
            <Spacer />
            {faces(c.faces ? c.faces : [], c.facesMore, p.face.md, ground as string, scheme.bubble, on)}
          </VStack>
        )}
      </HStack>
    );
  }
  return (
    <Background modifiers={[clipped(), containerBackground(ground, 'widget'), widgetURL(c.url)]}>
      {lead}
      <Background.Content>{behind}</Background.Content>
    </Background>
  );
};
