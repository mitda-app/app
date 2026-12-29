import MaskedView from '@react-native-masked-view/masked-view';
import { type ComponentType, type ReactElement, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { type LayoutChangeEvent, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useScrollViewOffset,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icon';
import { useStill } from '@/components/motion';
import { Touchable } from '@/components/touchable';
import { colors, control, iconSize, radius, scrollHint, shadow, space } from '@/constants/theme';
import { t } from '@/i18n';

type Edge = SharedValue<number>;

/**
 * For a horizontal `Animated.ScrollView` that should say when it hides more: spread `scroll` on it. `more.left` /
 * `more.right` run from 0 to 1 over the first `scrollHint.fade` points scrolled away from that end, on the UI thread,
 * so the chevron (`ScrollHint`) and the soft edge (`EdgeMask`) come in with the finger instead of switching on.
 * Scroll-linked opacity only, so it stays under Reduce Motion. `offset` is the scroll position.
 */
export function useScrollHints() {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollViewOffset(ref);
  const content = useSharedValue(0);
  const viewport = useSharedValue(0);
  const left = useDerivedValue(() => Math.min(1, Math.max(0, offset.get() / scrollHint.fade)));
  const right = useDerivedValue(() => (viewport.get() ? Math.min(1, Math.max(0, (content.get() - viewport.get() - offset.get()) / scrollHint.fade)) : 0));
  return {
    ref,
    offset,
    viewport,
    more: { left, right },
    scroll: {
      ref,
      onContentSizeChange: (w: number) => content.set(w),
      onLayout: (e: LayoutChangeEvent) => viewport.set(e.nativeEvent.layout.width),
    },
  };
}

type StripFrame = { x: number; width: number };

/**
 * A scrolling strip of choices (DayStrip on every platform) that keeps the picked one in view, built on `useScrollHints`.
 * Spread `scroll` on the `Animated.ScrollView` and put `item(value)` as `onLayout` on each choice's wrapper (or call
 * `place` with a frame measured another way). A pick scrolls there; layout (first frame, a new text size) puts it there
 * without motion. `onMove` also gets the frame.
 */
export function useRevealStrip<T>(value: T, onMove?: (frame: StripFrame, animated: boolean) => void) {
  const reduce = useReducedMotion();
  const still = useStill();
  const { more, scroll } = useScrollHints();
  const frames = useRef(new Map<T, StripFrame>());
  const viewport = useRef(0);
  const reveal = (to: T, animated: boolean) => {
    const frame = frames.current.get(to);
    if (!frame) return;
    onMove?.(frame, animated);
    scroll.ref.current?.scrollTo({ x: Math.max(0, frame.x + frame.width / 2 - viewport.current / 2), animated: animated && !reduce });
  };
  const picked = useEffectEvent(() => reveal(value, true));
  useEffect(() => picked(), [value]);
  const place = (v: T, frame: StripFrame) => {
    frames.current.set(v, frame);
    if (v === value) reveal(v, false);
  };
  return {
    reduce: still, // for what is drawn
    more,
    scroll: {
      ...scroll,
      onLayout: (e: LayoutChangeEvent) => {
        scroll.onLayout(e);
        viewport.current = e.nativeEvent.layout.width;
        reveal(value, false);
      },
    },
    place,
    item: (v: T) => (e: LayoutChangeEvent) => place(v, e.nativeEvent.layout),
  };
}

// The library's own types predate React 19's JSX checks.
export const Masked = MaskedView as unknown as ComponentType<{ style?: ViewStyle; maskElement: ReactElement; children: ReactNode }>;

/** The clear room at each end of `EdgeMask` that a `ScrollHint` floats over, with air before it, so a cut word is gone before the chevron. */
const clear = scrollHint.inset + iconSize.inline + space.sm;
/** The whole soft end: Android draws it as the scroll view's own fading edge (`fadingEdgeLength`) instead of a mask. */
const edgeFade = clear + scrollHint.fade;

/**
 * Android: the `fadingEdgeLength` of a scroller with `more` (`useScrollHints`, `useRevealStrip`). RN draws a fading edge
 * at full strength whatever the scroll position, so each end fades only while it hides more. Zero elsewhere.
 */
export function useEdgeFade(more: { left: Edge; right: Edge }) {
  const android = process.env.EXPO_OS === 'android';
  const [ends, setEnds] = useState({ start: 0, end: 0 });
  useAnimatedReaction(
    () => ({ start: android && more.left.get() > 0 ? edgeFade : 0, end: android && more.right.get() > 0 ? edgeFade : 0 }),
    (now, before) => {
      if (now.start !== before?.start || now.end !== before?.end) scheduleOnRN(setEnds, now);
    },
  );
  return ends;
}

/**
 * "There is more this way": a small chevron floating over one end of a horizontal scroller (put it after the `EdgeMask`,
 * in the same row), where the content has already faded out. It takes no room, so the row runs to its edge while there
 * is nothing more and nothing shifts when it comes and goes; it fades in as the row is scrolled away from that end and
 * never moves. Decorative (the scroller itself is what a screen reader moves), unless it gets `onPress`: then it is a
 * button for a mouse (a rail on a desktop, where nothing else scrolls it sideways), pressable only while it shows.
 * @use One per end of a horizontal control row that scrolls, after its `EdgeMask`, with `show` from `useScrollHints()`.
 * @not A card rail on a phone: a cut-off card already says it (`Rail` adds the hints itself on a wide web window). The days (`DayStrip` has it built in). A vertical list.
 * @limit Web: the chevron only. Android: no mask, the scroller's own fading edge (`edgeFade`). `onPress` only for a mouse.
 */
export function ScrollHint({ side, show, onPress }: { side: 'left' | 'right'; show: Edge; onPress?: () => void }) {
  const style = useAnimatedStyle(() => ({ opacity: show.get() }));
  const [on, setOn] = useState(false);
  useAnimatedReaction(
    () => show.get() > 0.5,
    (now, before) => {
      if (onPress && now !== before) scheduleOnRN(setOn, now);
    },
  );
  const chevron = <Icon name="chevron" size="inline" color={colors.secondaryLabel} />;
  return (
    <Animated.View
      pointerEvents={on ? 'box-none' : 'none'}
      style={[{ position: 'absolute', top: 0, bottom: 0, [side]: onPress ? 0 : scrollHint.inset, justifyContent: 'center', transform: [{ scaleX: side === 'left' ? -1 : 1 }] }, style]}>
      {onPress ? (
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t(side === 'left' ? 'common.scrollBack' : 'common.scrollOn')}
          onPress={onPress}
          style={{ width: control.md, height: control.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.surfaceRaised, boxShadow: shadow.floating }}>
          {chevron}
        </Touchable>
      ) : (
        chevron
      )}
    </Animated.View>
  );
}

/** One end of the mask: a gradient to transparent, then clear under the chevron; covered by solid while that edge hides nothing. */
function MaskEdge({ side, soft }: { side: 'left' | 'right'; soft: Edge }) {
  const solid = useAnimatedStyle(() => ({ opacity: 1 - soft.get() }));
  return (
    <View style={{ width: edgeFade, backgroundImage: `linear-gradient(to ${side}, black, transparent ${(scrollHint.fade / edgeFade) * 100}%)` }}>
      {/* design-ok: a mask, where black means opaque, not a colour */}
      <Animated.View style={[{ flex: 1, backgroundColor: 'black' }, solid]} />
    </View>
  );
}

/**
 * Wraps a horizontal scroller so its content runs out softly at an edge that hides more, towards the chevron, instead
 * of being cut off. A real alpha mask (the bar is glass: there is no background colour a gradient overlay could fade
 * to), so text and pill backgrounds fade alike. The softening comes in with the chevron. iOS and web; Android's day
 * strip uses its scroll view's own fading edge (`edgeFade`), which needs no mask.
 * @use Around the horizontal scroll view of a control row, with `more` from `useScrollHints()` and a `ScrollHint` after it for each end.
 * @not A gradient overlay in the background colour laid over the row: on glass there is no colour to fade to. A card rail on a phone (`Rail`). Android (`fadingEdgeLength` with `edgeFade`).
 * @limit iOS and web. It takes `flex: 1`, so it sits in a row.
 */
export function EdgeMask({ more, children }: { more: { left: Edge; right: Edge }; children: ReactNode }) {
  if (process.env.EXPO_OS === 'web') return <WebEdgeMask more={more}>{children}</WebEdgeMask>;
  // Android: the scroll view's own fading edge (`useEdgeFade`) is the soft end; a mask over it would fade twice.
  if (process.env.EXPO_OS === 'android') return <View style={{ flex: 1 }}>{children}</View>;
  return (
    <Masked
      style={{ flex: 1 }}
      maskElement={
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <MaskEdge side="left" soft={more.left} />
          {/* design-ok: a mask, where black means opaque, not a colour */}
          <View style={{ flex: 1, backgroundColor: 'black' }} />
          <MaskEdge side="right" soft={more.right} />
        </View>
      }>
      {children}
    </Masked>
  );
}

/** Web: the mask library is native only, so the same mask as CSS `mask-image`, its ends driven by the scroll. */
function WebEdgeMask({ more, children }: { more: { left: Edge; right: Edge }; children: ReactNode }) {
  const mask = useAnimatedStyle(() => {
    // design-ok: a mask, where black means opaque, not a colour
    const image = `linear-gradient(to right, rgba(0,0,0,${1 - more.left.get()}) ${clear}px, black ${edgeFade}px, black calc(100% - ${edgeFade}px), rgba(0,0,0,${1 - more.right.get()}) calc(100% - ${clear}px))`;
    return { maskImage: image, WebkitMaskImage: image } as object;
  });
  return <Animated.View style={[{ flex: 1 }, mask]}>{children}</Animated.View>;
}
