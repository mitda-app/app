import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { PosterCard } from '@/components/poster';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { control, float, icons, iconSize, radius, space, spring, swipeAway, usePoster } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

// `inset`: how far in from its box's left edge the drawing starts, as a share of the box (measured from each PNG's
// alpha; the glow and the "contain" fit leave a margin). Lets a crew at the start line up with the text, not the box.
const BLOBS = {
  smiling: { source: require('@/assets/images/illustrations/smiling-blob.png'), inset: 0.005 },
  cheering: { source: require('@/assets/images/illustrations/cheering-blob.png'), inset: 0.043 },
  calm: { source: require('@/assets/images/illustrations/calm-blob.png'), inset: 0.06 },
  cheeky: { source: require('@/assets/images/illustrations/cheeky-blob.png'), inset: 0.06 },
  bush: { source: require('@/assets/images/illustrations/bush-buddy.png'), inset: 0.219 },
  mushroom: { source: require('@/assets/images/illustrations/mushroom-buddy.png'), inset: 0.094 },
  // Objects for the venue dashboard's cards (owner, 2026-11-29): a place, its sign switched on, something to read.
  shop: { source: require('@/assets/images/illustrations/brick-shop.png'), inset: 0.044 },
  neon: { source: require('@/assets/images/illustrations/cocktail-sign.png'), inset: 0.145 },
  books: { source: require('@/assets/images/illustrations/book-stack.png'), inset: 0 },
  // Objects for announcements (src/components/announcement.tsx): a countdown, a notice, the way home.
  clock: { source: require('@/assets/images/illustrations/clock.png'), inset: 0.091 },
  stop: { source: require('@/assets/images/illustrations/stop-sign.png'), inset: 0.336 },
  bus: { source: require('@/assets/images/illustrations/bus-stop.png'), inset: 0.002 },
  bottle: { source: require('@/assets/images/illustrations/message-bottle.png'), inset: 0.257 },
  map: { source: require('@/assets/images/illustrations/treasure-map.png'), inset: 0 },
  cone: { source: require('@/assets/images/illustrations/traffic-cone.png'), inset: 0.15 },
  speaker: { source: require('@/assets/images/illustrations/audio-speaker.png'), inset: 0.258 },
  cake: { source: require('@/assets/images/illustrations/flower-cake.png'), inset: 0.051 },
  // The seasons (owner, 2026-12-14): Kitbitz' winter, Halloween, nature and summer kits.
  tree: { source: require('@/assets/images/illustrations/christmas-tree.png'), inset: 0.234 },
  snowman: { source: require('@/assets/images/illustrations/snowman.png'), inset: 0.107 },
  cane: { source: require('@/assets/images/illustrations/candy-cane.png'), inset: 0.238 },
  wreath: { source: require('@/assets/images/illustrations/holiday-wreath.png'), inset: 0.028 },
  flower: { source: require('@/assets/images/illustrations/simple-flower.png'), inset: 0.141 },
  rose: { source: require('@/assets/images/illustrations/rose-vase.png'), inset: 0.289 },
  parasol: { source: require('@/assets/images/illustrations/beach-parasol.png'), inset: 0.146 },
  palm: { source: require('@/assets/images/illustrations/palm-tree.png'), inset: 0.307 },
  pumpkin: { source: require('@/assets/images/illustrations/smiling-pumpkin.png'), inset: 0.018 },
  lollipop: { source: require('@/assets/images/illustrations/spiral-lollipop.png'), inset: 0.204 },
} as const;
export type BlobName = keyof typeof BLOBS;

// The one in the middle is the lead (bigger, higher); friends sit a little lower. Each picture carries its own glow,
// so they overlap to read as one group.
const SIZE = { lead: 116, friend: 84, solo: 104 } as const;
const overlap = space.xl;
const sizeOf = (crew: readonly BlobName[], i: number) => (crew.length === 1 ? SIZE.solo : i === Math.floor(crew.length / 2) ? SIZE.lead : SIZE.friend);

function Blob({ name, size, drop, phase, clock }: { name: BlobName; size: number; drop: number; phase: number; clock: SharedValue<number> }) {
  // A point on a circle, a phase apart per blob: up/down and a little sideways, never a turn that stops.
  const drift = useAnimatedStyle(() => {
    const a = 2 * Math.PI * (clock.get() + phase);
    return { transform: [{ translateY: Math.sin(a) * float.rise }, { translateX: Math.cos(a) * float.sway }, { rotate: `${Math.sin(a + 1) * float.tilt}deg` }] };
  });
  return (
    <Animated.View style={[{ marginTop: drop, marginHorizontal: -overlap / 2 }, drift]}>
      <Image source={BLOBS[name].source} style={{ width: size, height: size }} contentFit="contain" />
    </Animated.View>
  );
}

/**
 * The brand's characters (BRAND.md "The brand in the app"): glowing blobs floating together. One is a single friend,
 * three are "you and your people". Decorative. One linear clock drives all of them on a sine, so the float never
 * eases in or out. It only runs while its screen is in front and the caller doesn't say `still` (scrolled out of
 * sight), so the screen can go idle; it picks up where it stopped. Reduce Motion keeps them still.
 * @use The floating brand characters in the band of a `StoryCard` (it mounts them from `crew`), and on the public site's feature page.
 * @not Decoration behind titles or content: no decorative background shapes. A friendly empty state (`Message` with an illustration). The logo's hand (`WavingHand`).
 * @limit Decorative. `align="start"` at a text's edge; centred only for a group with nothing to line up with. Pass `still` when it is scrolled out of sight.
 */
export function BlobCrew({ crew, align = 'center', still }: { crew: readonly BlobName[]; align?: 'center' | 'start'; still?: boolean }) {
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const run = !reduce && !still && focused;
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!run) return;
    // From the phase it stopped at, one full turn per loop: the sine is the same at both ends, so nothing jumps.
    const from = clock.get() % 1;
    clock.set(withRepeat(withTiming(from + 1, { duration: float.ms, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(clock);
  }, [run, clock]);
  const lead = Math.floor(crew.length / 2);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: align === 'start' ? 'flex-start' : 'center' }}>
      {crew.map((name, i) => (
        <Blob
          key={`${name}${i}`}
          name={name}
          size={sizeOf(crew, i)}
          drop={i === lead ? 0 : space.lg}
          phase={i / crew.length}
          clock={clock}
        />
      ))}
    </View>
  );
}

/**
 * One of the brand's drawings, still, at any size: a picture to pick from, a small picture in a row.
 * @use A drawing as a thumbnail: the picture choices of an announcement, its row in the admin list.
 * @not The floating characters of a card (`BlobCrew`, mounted by `StoryCard`). An icon (`Icon`).
 * @limit Decorative: the control around it carries the label.
 */
export function BlobPicture({ name, size }: { name: BlobName; size: number }) {
  return <Image source={BLOBS[name].source} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
}

/** Marks a part of the card as changeable (the announcement builder): a small ink dot with a pencil at the part's corner. */
function Pencil({ inside }: { inside?: boolean }) {
  const p = usePoster();
  return (
    <View style={{ position: 'absolute', top: inside ? -iconSize.hero / 2 : -space.xs, right: inside ? 0 : -(iconSize.hero + space.xs), width: iconSize.hero, height: iconSize.hero, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: p.on }}>
      <Icon name="edit" size="inline" color={p.onFg} />
    </View>
  );
}

export type StoryRow = { icon: keyof typeof icons; text: string };

/**
 * A brand story card (owner, 2026-11-27: "the card is great, more cards like it"): the poster surface with the blob
 * crew in its own band and the × in its own corner, then a quiet eyebrow, the display title, rows with an icon each
 * or a line of body, and the card's actions (`children`). For moments that explain or invite; never for content
 * lists. `titleMaxScale`: cap Dynamic Type where a long word would otherwise break mid-word. `above`: a line over the
 * title that belongs to it (an announcement's count); `badge`: a sticker in the band's lower corner, beside the crew.
 * `edit`: the builder's card, where a tap on the drawing or on the words opens what changes them (each wears a pencil).
 * @use A moment that explains or invites: Entdecken's welcome card, the age question, the sign-up invitation on a shared list, the empty Pläne tab, the dashboard's status and guide cards, an announcement (`AnnouncementCard`).
 * @not Content such as events, places and lists (`LeadCard`, `PickCard`, `FeedRow`). A plain info box or prompt (`Card`). How one control works (`TipSpot`). A full-screen brand moment (`Poster`).
 * @limit A poster surface, and posters stay rare. The sideways swipe that closes it is native only.
 */
export function StoryCard({
  crew,
  align,
  eyebrow,
  above,
  badge,
  title,
  titleVariant = 'display',
  titleMaxScale,
  body,
  rows,
  onClose,
  closeLabel,
  still,
  edit,
  children,
}: {
  crew: readonly BlobName[];
  /** Where the crew stands: centred (a group), or at the start (one friend, next to the text's edge). */
  align?: 'center' | 'start';
  eyebrow?: string;
  above?: ReactNode;
  badge?: ReactNode;
  title: string;
  /** A step down for a title that is a whole sentence (an announcement): it would run to four lines at full size. */
  titleVariant?: 'display' | 'displayMedium';
  titleMaxScale?: number;
  body?: string;
  rows?: readonly StoryRow[];
  onClose?: () => void;
  closeLabel?: string;
  /** The crew stops floating (the card is scrolled out of sight). */
  still?: boolean;
  edit?: { art: () => void; artLabel: string; text: () => void; textLabel: string };
  children?: ReactNode;
}) {
  const p = usePoster();
  const card = (close: () => void) => (
    <PosterCard>
      {/* The drawings' glow leaves empty room under them: the words move up into it. */}
      <View style={{ marginBottom: -space.md }}>
        {/* At the start, the first drawing's left edge sits on the text's edge: its box (and overlap) pushed out by that. */}
        <View style={align === 'start' ? { marginLeft: overlap / 2 - BLOBS[crew[0]].inset * sizeOf(crew, 0) } : undefined}>
          {edit ? (
            <Touchable onPress={edit.art} accessibilityRole="button" accessibilityLabel={edit.artLabel} style={{ alignSelf: 'flex-start' }}>
              <BlobCrew crew={crew} align={align} still={still} />
              <Pencil />
            </Touchable>
          ) : (
            <BlobCrew crew={crew} align={align} still={still} />
          )}
        </View>
        {onClose ? (
          // Its own corner: nothing of the crew reaches it.
          <View style={{ position: 'absolute', top: 0, right: 0 }}>
            <IconButton icon="close" size="sm" label={closeLabel ?? ''} color={p.fg} background={p.card} onPress={close} />
          </View>
        ) : null}
        {/* Under the ×, over the words: the crew stands at the start, so the corner is free. */}
        {badge ? <View style={{ position: 'absolute', right: 0, bottom: space.lg }}>{badge}</View> : null}
      </View>
      {(() => {
        const words = (
          <>
        {eyebrow ? (
          <ThemedText variant="label" style={{ color: p.muted }}>
            {eyebrow}
          </ThemedText>
        ) : null}
        {edit ? null : above}
        <ThemedText variant={titleVariant} accessibilityRole="header" aria-level={3} maxFontSizeMultiplier={titleMaxScale} style={{ color: p.fg }}>
          {title}
        </ThemedText>
        {body ? <ThemedText style={{ color: p.muted }}>{body}</ThemedText> : null}
          </>
        );
        return edit ? (
          // The line over the title is its own part there (an announcement's count opens the countdown, not the words).
          <View style={{ gap: space.xs }}>
            {above}
            <Touchable onPress={edit.text} accessibilityRole="button" accessibilityLabel={edit.textLabel} style={{ gap: space.xs, alignSelf: 'flex-start', maxWidth: '100%' }}>
              {words}
              {/* On the block's own corner: the words may fill the card's width, and beside them would be outside it. */}
              <Pencil inside />
            </Touchable>
          </View>
        ) : (
          <View style={{ gap: space.xs }}>{words}</View>
        );
      })()}
      {rows?.length ? (
        <View style={{ gap: space.md }}>
          {rows.map((row) => (
            <View key={row.text} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ width: control.md, height: control.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: p.card }}>
                <Icon name={row.icon} size="body" color={p.fg} />
              </View>
              <ThemedText variant="subhead" style={{ flex: 1, color: p.fg }}>
                {row.text}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </PosterCard>
  );
  return onClose && process.env.EXPO_OS !== 'web' ? <SwipeAway onAway={onClose}>{card}</SwipeAway> : card(onClose ?? (() => {}));
}

/**
 * A dismissible card goes with a sideways swipe, either way (MOTION.md §4): it follows the finger, fades as it goes,
 * and past `swipeAway` (distance or a fling) it leaves the screen and calls `onAway`; short of it, it springs back.
 * The × (`children`' close) leaves the same way, to the right. The list closes the gap (feed: `itemLayoutAnimation`).
 */
function SwipeAway({ onAway, children }: { onAway: () => void; children: (close: () => void) => ReactNode }) {
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  // Above `pan`: a worklet is captured when the gesture's callbacks are built, and one declared later is still undefined there (UI-thread crash).
  function leave(side: number, velocity = 0) {
    'worklet';
    // Out on a spring that carries the fling; clamped, so it is over the moment the card is out of sight.
    x.set(withSpring(side * width.get() * 1.2, { ...spring.fast, velocity, overshootClamping: true }, (done) => done && scheduleOnRN(onAway)));
  }
  const pan = usePanGesture({
    // Sideways only: a vertical drag stays the page's scroll.
    activeOffsetX: [-space.md, space.md],
    failOffsetY: [-space.md, space.md],
    onUpdate: (e) => {
      'worklet';
      x.set(e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      const away = Math.abs(e.translationX) > width.get() * swipeAway.distance || Math.abs(e.velocityX) > swipeAway.velocity;
      if (!away) {
        x.set(withSpring(0, { ...spring.default, velocity: e.velocityX }));
        return;
      }
      leave(Math.sign(e.translationX || e.velocityX) || 1, e.velocityX);
      scheduleOnRN(haptic.select);
    },
  });
  const follow = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(x.get()), [0, width.get() || 1], [1, 0], 'clamp'),
    transform: [{ translateX: x.get() }, { rotate: `${interpolate(x.get(), [-(width.get() || 1), width.get() || 1], [-4, 4], 'clamp')}deg` }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={follow} onLayout={(e) => width.set(e.nativeEvent.layout.width)}>
        {children(() => leave(1))}
      </Animated.View>
    </GestureDetector>
  );
}
