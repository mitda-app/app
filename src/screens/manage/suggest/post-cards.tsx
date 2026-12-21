// The three things a text becomes (docs/design/mockups/ai-place.html, section 3): the post under its picture, the sticker
// on a story, a WhatsApp message over its link. All at one height, side by side, so nothing under them ever moves.
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { POST_KINDS, type PostKind } from '@convex/lib/post';
import { cardSurface } from '@/components/card';
import { DealHem } from '@/components/card-frame';
import { Media } from '@/components/media';
import { fadeIn, fadeOut, slide } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandSurface, colors, detailScrim, radius, shadow, space, stickerTilt, suggest, touchTarget } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { formatDayDate, formatShort, formatTime } from '@/utils/format';

import type { PostEvent } from './post';

const p = (key: string, options?: Record<string, unknown>) => t<string>(`manage.suggest.post.${key}`, options);

/**
 * A text whose words move when it changes: those that stay glide to their new place, the others leave and rise in. Read
 * out as one text. shortcut: on the web a word that stays is simply at its new place (`slide` there).
 */
function Words({ text, color }: { text: string; color?: string }) {
  const seen = new Map<string, number>();
  const words = text.split(/\s+/).map((word) => {
    const bare = word.replace(/[.,:]+$/, '');
    const n = (seen.get(bare) ?? 0) + 1;
    seen.set(bare, n);
    return { word, key: `${bare}#${n}` };
  });
  return (
    <LayoutAnimationConfig skipEntering>
      <View accessible accessibilityLabel={text} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xs }}>
        {words.map(({ word, key }) => (
          <Animated.View key={key} entering={fadeIn} exiting={fadeOut} layout={slide}>
            {/* design-ok: the caller says the colour of the surface it stands on (ink on the sticker); unset, the card's own label */}
            <ThemedText style={color ? { color } : undefined}>{word}</ThemedText>
          </Animated.View>
        ))}
      </View>
    </LayoutAnimationConfig>
  );
}

type CardProps = { event: PostEvent; text: string | undefined; width: number; onPress?: () => void };

/** A tap changes its text. */
function Card({ width, onPress, children }: Pick<CardProps, 'width' | 'onPress'> & { children: ReactNode }) {
  // A dark sheet has the plain surface's own tone: there the card is the raised one.
  const dark = useColorScheme() === 'dark';
  return (
    <Touchable accessibilityRole="button" accessibilityLabel={p('tapText')} onPress={onPress} disabled={!onPress} style={[cardSurface, { width, minHeight: suggest.post.height }, dark && { backgroundColor: colors.surfaceRaised }]}>
      {children}
    </Touchable>
  );
}

export function Picture({ event, aspect }: { event: PostEvent; aspect: number }) {
  return <Media image={event.image} kind="event" seed={event.eventId} categories={event.categories} aspect={aspect} dot={false} />;
}

function Post({ event, text, ...card }: CardProps) {
  return (
    <Card {...card}>
      <Picture event={event} aspect={suggest.post.picture} />
      <View style={{ padding: space.lg }}>{text ? <Words text={text} /> : null}</View>
    </Card>
  );
}

/** The sticker guests already share (convex/card.tsx), with the Place's own sentence in it. */
function Story({ event, text, ...card }: CardProps) {
  return (
    <Card {...card}>
      <View style={StyleSheet.absoluteFill}>
        <Picture event={event} aspect={card.width / suggest.post.height} />
        <View style={[StyleSheet.absoluteFill, { backgroundImage: detailScrim }]} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: suggest.post.sticker, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: brandSurface.flamingo, boxShadow: shadow.sticker, transform: [{ rotate: stickerTilt[0] }] }}>
          <View style={{ padding: space.lg, gap: space.xs }}>
            <ThemedText variant="captionStrong" style={{ color: brandSurface.ink }}>
              {`${formatDayDate(event.startsAt)} · ${formatTime(event.startsAt)}`}
            </ThemedText>
            <ThemedText variant="displayStub" numberOfLines={3} style={{ color: brandSurface.ink }}>
              {event.title}
            </ThemedText>
            <View style={{ minHeight: touchTarget }}>{text ? <Words text={text} color={brandSurface.ink} /> : null}</View>
          </View>
          {event.deal ? <DealHem compact tier={event.deal} /> : null}
          <ThemedText variant="captionStrong" style={{ color: brandSurface.ink, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
            mitda.de
          </ThemedText>
        </View>
      </View>
    </Card>
  );
}

function WhatsApp({ event, text, ...card }: CardProps) {
  return (
    <Card {...card}>
      <View style={{ margin: space.sm, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ width: suggest.post.link }}>
          <Picture event={event} aspect={1} />
        </View>
        <View style={{ flex: 1, paddingRight: space.sm }}>
          <ThemedText variant="label" numberOfLines={1}>
            {event.title}
          </ThemedText>
          <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
            {event.placeName ? p('where', { date: formatDayDate(event.startsAt), place: event.placeName }) : formatShort(event.startsAt)}
          </ThemedText>
          <ThemedText variant="caption" tone="secondaryLabel">
            mitda.de
          </ThemedText>
        </View>
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, paddingTop: space.sm }}>{text ? <Words text={text} /> : null}</View>
    </Card>
  );
}

export const CARDS = { post: Post, story: Story, whatsapp: WhatsApp };

/** The three side by side: swiped, or picked above. */
export function Pager({ kind, onKind, children }: { kind: PostKind; onKind: (kind: PostKind) => void; children: (width: number) => ReactNode }) {
  const [room, setRoom] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const going = useRef<number>(undefined); // where a pick above is taking it: what it passes on the way is no pick
  // The next one looks in at the edge; the last one ends there.
  const width = Math.min(Math.max(0, room - space.xxxl), suggest.post.width);
  const last = Math.max(0, (width + space.md) * POST_KINDS.length - space.md - room);
  const at = (i: number) => Math.min(i * (width + space.md), last);
  const index = POST_KINDS.indexOf(kind);
  const follow = useEffectEvent((to: number) => {
    going.current = at(to);
    scroll.current?.scrollTo({ x: at(to), animated: true });
  });
  useEffect(() => {
    if (room) follow(index);
  }, [index, room]);
  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ minHeight: suggest.post.height }}>
      {room ? (
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToOffsets={POST_KINDS.map((_, i) => at(i))}
          scrollEventThrottle={32}
          onScrollBeginDrag={() => (going.current = undefined)}
          onScroll={(e) => {
            const { x } = e.nativeEvent.contentOffset;
            if (going.current !== undefined) {
              if (Math.abs(x - going.current) < space.xs) going.current = undefined;
              return;
            }
            // At the desk two of them end at the same spot: the picked one stays picked.
            if (Math.abs(x - at(index)) < space.xs) return;
            const near = POST_KINDS.map((k, i) => ({ k, far: Math.abs(at(i) - x) })).sort((a, b) => a.far - b.far)[0].k;
            if (near !== kind) onKind(near);
          }}
          contentContainerStyle={{ gap: space.md }}>
          {children(width)}
        </ScrollView>
      ) : null}
    </View>
  );
}
