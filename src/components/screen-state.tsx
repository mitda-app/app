import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { iconSize, MaxContentWidth, nativeTabBar, space, type icons } from '@/constants/theme';

/** CC0 illustrations from Kitbitz (kitbitz.art): always big and alone, never in place of a small icon. Friendly states only, never errors. */
// The files are cropped to their visible pixels; `ar` (width / height) is the file's, so each one can get the same area.
const illustrations = {
  'sleepy-bed': { src: require('@/assets/images/illustrations/sleepy-bed.png'), ar: 578 / 1002 },
  'lips-sofa': { src: require('@/assets/images/illustrations/lips-sofa.png'), ar: 804 / 585 },
  'message-bottle': { src: require('@/assets/images/illustrations/message-bottle.png'), ar: 176 / 329 },
  'bus-stop': { src: require('@/assets/images/illustrations/bus-stop.png'), ar: 1209 / 1007 },
  'kitten-lamp': { src: require('@/assets/images/illustrations/kitten-lamp.png'), ar: 379 / 405 },
  'smiling-blob': { src: require('@/assets/images/illustrations/smiling-blob.png'), ar: 384 / 366 },
  clock: { src: require('@/assets/images/illustrations/clock.png'), ar: 184 / 220 },
  'heart-stool': { src: require('@/assets/images/illustrations/heart-stool.png'), ar: 386 / 384 },
  'desert-cacti': { src: require('@/assets/images/illustrations/desert-cacti.png'), ar: 461 / 396 },
  'one-way-sign': { src: require('@/assets/images/illustrations/one-way-sign.png'), ar: 280 / 684 },
};

export type IllustrationName = keyof typeof illustrations;

/**
 * Same visual weight for every shape: the area of an `iconSize.illustration` square, a tall one capped at 1.25× that height.
 * `scale` < 1 only where the art heads a note above more content, never down to icon size.
 */
export function Illustration({ name, scale = 1 }: { name: IllustrationName; scale?: number }) {
  const { src, ar } = illustrations[name];
  const side = iconSize.illustration * scale;
  const height = Math.min(side / Math.sqrt(ar), side * 1.25);
  // Decorative: the title below carries the meaning. The extra margin sets the art apart from the text block it heads.
  return <Image source={src} contentFit="contain" accessible={false} style={{ width: height * ar, height, marginBottom: space.sm }} />;
}

/** Empty / error / not-found message with one next step. Witty copy lives in i18n. `hand` = the brand symbol and illustrations: friendly empty states only, never errors. */
export function Message({
  icon,
  title,
  body,
  action,
}: {
  icon: keyof typeof icons | 'hand' | IllustrationName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xxxl, paddingHorizontal: space.xl }}>
      {icon === 'hand' ? (
        <BrandMark kind="symbol" size={72} />
      ) : icon in illustrations ? (
        <Illustration name={icon as IllustrationName} />
      ) : (
        <Icon name={icon as keyof typeof icons} size="hero" />
      )}
      <ThemedText variant="headline" style={{ textAlign: 'center' }}>
        {title}
      </ThemedText>
      {body ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
          {body}
        </ThemedText>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} variant="tonal" style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}


/**
 * Centres its child in what the eye sees, not in the screen: from where it starts down to the tab bar, or to the
 * keyboard while it is open. The height follows the keyboard frame by frame. `aboveKeyboard` is chrome that rides on
 * the keyboard (the search tab's floating field). For an empty state below other content (filters, a title, the Drop).
 * Must not sit inside a moving parent (`StaggerIn`): its start is measured once, on layout.
 */
export function VisibleCenter({ children, aboveKeyboard = 0 }: { children: ReactNode; aboveKeyboard?: number }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [top, setTop] = useState<number>();
  const { height: screen } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();
  const rest = insets.bottom + nativeTabBar;
  const fill = useAnimatedStyle(() => {
    if (top === undefined) return {};
    const bottom = keyboard.height.value > 0 ? Math.max(keyboard.height.value + aboveKeyboard, rest) : rest;
    return { minHeight: Math.max(0, screen - top - bottom) };
  });
  return (
    <View ref={ref} onLayout={() => ref.current?.measureInWindow((_x, y) => setTop(y))}>
      <Animated.View style={[{ justifyContent: 'center' }, fill]}>{children}</Animated.View>
    </View>
  );
}

/** A message that is the whole screen: centred, so the art never sits under the status bar or the floating back button. */
export function ScreenMessage(props: Parameters<typeof Message>[0]) {
  return (
    <ThemedView style={{ flex: 1, justifyContent: 'center' }}>
      <Message {...props} />
    </ThemedView>
  );
}

/** Detail-screen skeleton while loading (undefined), or a not-found message (null). */
export function DetailState({ loading, notFound }: { loading: boolean; notFound: { title: string; back: string; onBack: () => void } }) {
  return (
    <ThemedView style={{ flex: 1, justifyContent: loading ? undefined : 'center' }}>
      <Stack.Screen options={{ title: '' }} />
      {loading ? (
        <View style={{ padding: space.lg, gap: space.md, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
          <Skeleton width="40%" height={16} />
          <Skeleton width="80%" height={36} />
          <Skeleton height={96} />
        </View>
      ) : (
        <Message icon="empty" title={notFound.title} action={{ label: notFound.back, onPress: notFound.onBack }} />
      )}
    </ThemedView>
  );
}
