import MaskedView from '@react-native-masked-view/masked-view';
import { type ComponentType, type ReactElement, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedRef, useAnimatedStyle, useDerivedValue, useScrollViewOffset, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { colors, iconSize, scrollHint } from '@/constants/theme';

type Edge = SharedValue<number>;

/**
 * For a horizontal `Animated.ScrollView` that should say when it hides more: put `ref` on it and keep `content` and
 * `viewport` (its widths) up to date. `more.left` / `more.right` run from 0 to 1 over the first `scrollHint.fade`
 * points scrolled away from that end, on the UI thread, so the chevron (`ScrollHint`) and the soft edge (`EdgeMask`)
 * come in with the finger instead of switching on. Scroll-linked opacity only, so it stays under Reduce Motion.
 */
export function useScrollHints() {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollViewOffset(ref);
  const content = useSharedValue(0);
  const viewport = useSharedValue(0);
  const left = useDerivedValue(() => Math.min(1, Math.max(0, offset.get() / scrollHint.fade)));
  const right = useDerivedValue(() => (viewport.get() ? Math.min(1, Math.max(0, (content.get() - viewport.get() - offset.get()) / scrollHint.fade)) : 0));
  return { ref, content, viewport, more: { left, right } };
}

// The library's own types predate React 19's JSX checks.
const Masked = MaskedView as unknown as ComponentType<{ style?: ViewStyle; maskElement: ReactElement; children: ReactNode }>;

/** The clear room at each end of `EdgeMask` that a `ScrollHint` floats over. */
const clear = scrollHint.inset + iconSize.inline;

/**
 * "There is more this way": a small chevron floating over one end of a horizontal scroller (put it after the `EdgeMask`,
 * in the same row), where the content has already faded out. It takes no room, so the row runs to its edge while there
 * is nothing more and nothing shifts when it comes and goes; it fades in as the row is scrolled away from that end and
 * never moves. Decorative (the scroller itself is what a screen reader moves).
 */
export function ScrollHint({ side, show }: { side: 'left' | 'right'; show: Edge }) {
  const style = useAnimatedStyle(() => ({ opacity: show.get() }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', top: 0, bottom: 0, [side]: scrollHint.inset, justifyContent: 'center', transform: [{ scaleX: side === 'left' ? -1 : 1 }] }, style]}>
      <Icon name="chevron" size="inline" color={colors.secondaryLabel} />
    </Animated.View>
  );
}

/** One end of the mask: a gradient to transparent, then clear under the chevron; covered by solid while that edge hides nothing. */
function MaskEdge({ side, soft }: { side: 'left' | 'right'; soft: Edge }) {
  const solid = useAnimatedStyle(() => ({ opacity: 1 - soft.get() }));
  const width = scrollHint.fade + clear;
  return (
    <View style={{ width, backgroundImage: `linear-gradient(to ${side}, black, transparent ${(scrollHint.fade / width) * 100}%)` }}>
      <Animated.View style={[{ flex: 1, backgroundColor: 'black' }, solid]} />
    </View>
  );
}

/**
 * Wraps a horizontal scroller so its content runs out softly at an edge that hides more, towards the chevron, instead
 * of being cut off. A real alpha mask (the bar is glass: there is no background colour a gradient overlay could fade
 * to), so text and pill backgrounds fade alike. The softening comes in with the chevron.
 */
export function EdgeMask({ more, children }: { more: { left: Edge; right: Edge }; children: ReactNode }) {
  if (process.env.EXPO_OS === 'web') return <WebEdgeMask more={more}>{children}</WebEdgeMask>;
  return (
    <Masked
      style={{ flex: 1 }}
      maskElement={
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <MaskEdge side="left" soft={more.left} />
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
    const end = clear + scrollHint.fade;
    const image = `linear-gradient(to right, rgba(0,0,0,${1 - more.left.get()}) ${clear}px, black ${end}px, black calc(100% - ${end}px), rgba(0,0,0,${1 - more.right.get()}) calc(100% - ${clear}px))`;
    return { maskImage: image, WebkitMaskImage: image } as object;
  });
  return <Animated.View style={[{ flex: 1 }, mask]}>{children}</Animated.View>;
}
