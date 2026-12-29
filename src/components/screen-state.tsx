import { useConvexConnectionState } from 'convex/react';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WithAppBanner } from '@/components/app-banner';
import { LiveBlob } from '@/components/blob';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LinkFoot } from '@/components/link-frame';
import { Skeleton, SkeletonRows } from '@/components/skeleton';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebHomeMark } from '@/components/web-home-mark';
import { colors, iconSize, markSize, MaxContentWidth, nativeTabBar, radius, space, type icons } from '@/constants/theme';
import { useAnimatedKeyboardHeight } from '@/hooks/use-animated-keyboard-height';
import { t } from '@/i18n';
import { seesErrors } from '@/utils/manage-error';
import { askServer, useServerAnswer } from '@/utils/server-reach';

/** CC0 illustrations from Kitbitz (kitbitz.art): always big and alone, never in place of a small icon. Friendly states only, never errors. */
// The files are cropped to their visible pixels; `ar` (width / height) is the file's, so each one can get the same area.
const illustrations = {
  'sleepy-bed': { src: require('@/assets/images/illustrations/sleepy-bed.png'), ar: 578 / 1002 },
  'lips-sofa': { src: require('@/assets/images/illustrations/lips-sofa.png'), ar: 804 / 585 },
  'message-bottle': { src: require('@/assets/images/illustrations/message-bottle.png'), ar: 176 / 329 },
  'bus-stop': { src: require('@/assets/images/illustrations/bus-stop.png'), ar: 1209 / 1007 },
  'kitten-lamp': { src: require('@/assets/images/illustrations/kitten-lamp.png'), ar: 379 / 405 },
  'smiling-blob': { src: require('@/assets/images/illustrations/smiling-blob.png'), ar: 384 / 366 },
  'calm-blob': { src: require('@/assets/images/illustrations/calm-blob.png'), ar: 432 / 422 },
  'cheering-blob': { src: require('@/assets/images/illustrations/cheering-blob.png'), ar: 416 / 406 },
  'cheeky-blob': { src: require('@/assets/images/illustrations/cheeky-blob.png'), ar: 432 / 422 },
  clock: { src: require('@/assets/images/illustrations/clock.png'), ar: 184 / 220 },
  'heart-stool': { src: require('@/assets/images/illustrations/heart-stool.png'), ar: 386 / 384 },
  'desert-cacti': { src: require('@/assets/images/illustrations/desert-cacti.png'), ar: 461 / 396 },
  'one-way-sign': { src: require('@/assets/images/illustrations/one-way-sign.png'), ar: 280 / 684 },
  'shovel-sand': { src: require('@/assets/images/illustrations/shovel-sand.png'), ar: 464 / 744 },
  'round-table': { src: require('@/assets/images/illustrations/round-table.png'), ar: 732 / 913 },
  'treasure-map': { src: require('@/assets/images/illustrations/treasure-map.png'), ar: 526 / 321 },
};

type IllustrationName = keyof typeof illustrations;

// In a `Message` the three friends are alive (BRAND.md "The blob"): who stands there, and what he does once on arriving.
const friends = {
  'calm-blob': { friend: 'teal' },
  'cheering-blob': { friend: 'blue', act: 'cheer' },
  'cheeky-blob': { friend: 'pink', act: 'shrug' },
} as const;

/**
 * Same visual weight for every shape: the area of an `iconSize.illustration` square, a tall one capped at 1.25× that height.
 * `scale` < 1 only where the art heads a note above more content, never down to icon size.
 * @use The big picture of a friendly state that `Message` can't hold: a note with its own layout above more content (the feed's "nothing tonight" note). Otherwise pass the name as `Message`'s `icon`.
 * @not An error or not-found state (`Message` with an icon). A small glyph in a row or button (`Icon`). Brand characters on a story card (`StoryCard` with `BlobCrew`).
 * @limit Always big and alone, one per state. Decorative: the title under it carries the meaning.
 */
export function Illustration({ name, scale = 1 }: { name: IllustrationName; scale?: number }) {
  const { src, ar } = illustrations[name];
  const side = iconSize.illustration * scale;
  const height = Math.min(side / Math.sqrt(ar), side * 1.25);
  // Decorative: the title below carries the meaning. The extra margin sets the art apart from the text block it heads.
  return <Image source={src} contentFit="contain" accessible={false} style={{ width: height * ar, height, marginBottom: space.sm }} />;
}

/**
 * The error itself, for an admin: selectable, a long stack scrolls in its box.
 * @use Under an error screen's words, with `adminError(error)` (undefined for everyone else). `Message` has it built in as `detail`.
 * @not Anything a guest or a Place may read (`Message`, `StatusLine`).
 */
export function ErrorDetail({ text }: { text?: string }) {
  const { height } = useWindowDimensions();
  if (!text) return null;
  return (
    // Its own surface with its own labels, on a poster too.
    <OnSoft.Provider value={false}>
      <ScrollView
        nestedScrollEnabled
        style={{ flexGrow: 0, alignSelf: 'stretch', maxHeight: height / 3, marginTop: space.sm, borderRadius: radius.md, backgroundColor: colors.surface }}
        contentContainerStyle={{ padding: space.md, gap: space.xs }}>
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('common.adminOnly')}
        </ThemedText>
        <ThemedText variant="caption" selectable>
          {text}
        </ThemedText>
      </ScrollView>
    </OnSoft.Provider>
  );
}

/**
 * Empty / error / not-found message with one next step. Witty copy lives in i18n. `hand` = the brand symbol and illustrations: friendly empty states only, never errors.
 * @use The empty, error or not-found state of a list or block inside a screen: an icon or illustration, one line, one next step.
 * @not The whole screen (`ScreenMessage`). An error of an action (`StatusLine` above it). Loading (`Skeleton`). Bare grey text or a `ListRow` used as text. A tip or an invitation (`StoryCard`).
 * @limit One action, tonal; `filled` only where it is the screen's one way on (a guest's sign-in, a whole-screen message). The hand and illustrations never on errors. On every platform: no native empty state.
 */
export function Message({
  icon,
  title,
  body,
  action,
  detail,
}: {
  icon: keyof typeof icons | 'hand' | IllustrationName;
  title: string;
  body?: string;
  /** `variant`: tonal by default; `filled` when this is the screen's only way on (it counts as the screen's filled control). */
  action?: { label: string; onPress: () => void; variant?: 'filled' | 'tonal' };
  /** The error itself, for admins (`adminError`). */
  detail?: string;
}) {
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xxxl, paddingHorizontal: space.xl }}>
      {icon === 'hand' ? (
        <BrandMark kind="symbol" size={markSize.lg} />
      ) : icon in friends ? (
        // His box is the picture's: the same size and the same gap to the title as `Illustration`.
        <View style={{ marginBottom: space.sm }}>
          <LiveBlob size={iconSize.illustration} enter="hop" {...friends[icon as keyof typeof friends]} />
        </View>
      ) : icon in illustrations ? (
        <Illustration name={icon as IllustrationName} />
      ) : (
        // Quieter than the title: the words carry the state, the glyph only marks it.
        <Icon name={icon as keyof typeof icons} size="hero" color={colors.secondaryLabel} />
      )}
      <ThemedText variant="headline" style={{ textAlign: 'center' }}>
        {title}
      </ThemedText>
      {body ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
          {body}
        </ThemedText>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} variant={action.variant ?? 'tonal'} style={{ marginTop: space.sm }} /> : null}
      <ErrorDetail text={detail} />
    </View>
  );
}

/** How long a load may wait without a connection before its skeleton gives way to the error (golden rule 12). */
const OFFLINE_AFTER = 8000;
/** So long before that we ask whose fault it is, so the right words are there at once. */
const ASK_LEAD = 1500;

/**
 * The error state of a loading screen: true once `loading` has waited `OFFLINE_AFTER` without a connection to the
 * backend, so the screen shows `OfflineMessage` instead of its skeleton. Convex reconnects by itself: the moment the
 * connection or the data is back this turns false and the screen recovers without a tap. `retry` starts the wait over.
 * `after`: a shorter wait, for a screen that has something kept to show instead.
 */
export function useOffline(loading: boolean, after = OFFLINE_AFTER) {
  const { isWebSocketConnected } = useConvexConnectionState();
  const stuck = loading && !isWebSocketConnected;
  const [late, setLate] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!stuck) return;
    const ask = setTimeout(askServer, after - ASK_LEAD);
    const id = setTimeout(() => setLate(true), after);
    return () => {
      clearTimeout(ask);
      clearTimeout(id);
      setLate(false);
    };
  }, [stuck, round, after]);
  return { offline: stuck && late, retry: () => setRound((r) => r + 1) };
}

/**
 * The error of `useOffline`, with its retry. It says whose fault it is: the phone's connection, or our server (`useServerAnswer`).
 * `onKept`: the phone kept tonight's plan, so the button leads there (the retry only restarts the wait).
 * @use In place of a screen's skeleton once `useOffline(loading)` says `offline`; `onRetry` is its `retry`.
 * @not An error that is not a missing connection (`Message` with its own words). A failed action (`StatusLine`, or a toast for row actions). A page for one entry (`DetailMissing` has it built in).
 */
export function OfflineMessage({ onRetry, onKept }: { onRetry: () => void; onKept?: () => void }) {
  const answer = useServerAnswer();
  const { connectionRetries } = useConvexConnectionState();
  return (
    <Message
      icon={answer ? 'warning' : 'offline'}
      title={t(answer ? 'common.serverTitle' : 'feed.errorTitle')}
      body={t(answer ? 'common.serverDown' : 'common.offline')}
      detail={seesErrors() ? `${process.env.EXPO_PUBLIC_CONVEX_URL}\n${answer ?? 'no answer'}, ${connectionRetries} failed connection attempts` : undefined}
      action={onKept ? { label: t('planTab.keptOpen'), onPress: onKept } : { label: t('common.retry'), onPress: onRetry }}
    />
  );
}

/**
 * Centres its child in what the eye sees, not in the screen: from where it starts down to the tab bar, or to the
 * keyboard while it is open. The height follows the keyboard frame by frame. `aboveKeyboard` is chrome that rides on
 * the keyboard (the search tab's floating field). For an empty state below other content (filters, a title, the Drop).
 * Must not sit inside a moving parent (`StaggerIn`): its start is measured once, on layout.
 * @use Around a `Message` on a tab root when other content sits above it (the feed under its filters, the search tab under its chips), so it is centred in the room left.
 * @not A message that is the whole screen (`ScreenMessage`). A sheet. Centring with a fixed height or padding.
 * @limit Tab roots, or a pushed page with `tabBar={false}`. Not inside a `StaggerIn` or any parent that moves.
 */
export function VisibleCenter({ children, aboveKeyboard = 0, tabBar = true }: { children: ReactNode; aboveKeyboard?: number; /** false on a pushed page: no tab bar to leave room for. */ tabBar?: boolean }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [top, setTop] = useState<number>();
  const { height: screen } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboardHeight();
  const rest = insets.bottom + (tabBar ? nativeTabBar : 0);
  const fill = useAnimatedStyle(() => {
    if (top === undefined) return {};
    const bottom = keyboard.value > 0 ? Math.max(keyboard.value + aboveKeyboard, rest) : rest;
    return { minHeight: Math.max(0, screen - top - bottom) };
  });
  return (
    <View ref={ref} onLayout={() => ref.current?.measureInWindow((_x, y) => setTop(y))}>
      <Animated.View style={[{ justifyContent: 'center' }, fill]}>{children}</Animated.View>
    </View>
  );
}

/**
 * Web: what a page opened from a shared link keeps while it is only a message or a skeleton (PLATFORMS.md "Web rules"):
 * the app banner, and the wordmark where the page's eyebrow has it; opened cold, the link pages' top and foot instead
 * (`LinkTop`, `LinkFoot`). Native: the children alone.
 */
function LinkChrome({ on, children }: { on?: boolean; children: ReactNode }) {
  if (!on) return children;
  const page = (
    <>
      <View style={{ padding: space.lg, paddingBottom: 0, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
        <WebHomeMark />
      </View>
      {children}
      <LinkFoot padded />
    </>
  );
  // Web: message and foot together are taller than a phone, so the page scrolls; squeezed, the foot ran over the message.
  return <WithAppBanner>{process.env.EXPO_OS === 'web' ? <ScrollView contentContainerStyle={{ flexGrow: 1 }}>{page}</ScrollView> : page}</WithAppBanner>;
}

/**
 * A message that is the whole screen: centred, so the art never sits under the status bar or the floating back button.
 * Its action is the screen's one way on, so it is `filled` unless the caller says otherwise (errors pass `tonal`).
 * @use A screen that has nothing but its message: signed out, not found, broken, nothing here yet. Same props as `Message`, plus `link` on a page opened from a shared link.
 * @not A message with other content above or below it (`Message`, in `VisibleCenter` on a tab root). A page whose one entry is loading or gone (`DetailMissing`).
 * @limit One per screen. It brings its own background and fills the screen.
 */
export function ScreenMessage({ link, ...props }: Parameters<typeof Message>[0] & { /** A page opened from a shared link: on the web it keeps the app banner and the wordmark. */ link?: boolean }) {
  return (
    <ThemedView style={{ flex: 1 }}>
      <LinkChrome on={link}>
        <View style={{ flexGrow: 1, justifyContent: 'center' }}>
          <Message {...props} action={props.action && { variant: 'filled', ...props.action }} />
        </View>
      </LinkChrome>
    </ThemedView>
  );
}

/**
 * Detail-screen skeleton while loading (undefined), the error when that takes too long offline, or a not-found message (null).
 * @use Inside `DetailMissing` (`detail.tsx`) only, which fills in the words and the way home: the three states of a page for one entry that is loading or gone.
 * @not In a screen directly (`DetailMissing`). The loading state of an event or place page (`DetailSkeleton`). A list screen's states (`Skeleton` shaped like the list, `Message`, `OfflineMessage`).
 * @limit It clears the native bar's title and fills the screen. On the web it carries the app banner and the wordmark.
 */
export function DetailState({ loading, notFound }: { loading: boolean; notFound: { title: string; back: string; onBack: () => void } }) {
  const { offline, retry } = useOffline(loading);
  return (
    <ThemedView style={{ flex: 1 }}>
      {/* Web: the wordmark is the way home, so no bar above it (its back button would sit on the mark). */}
      <Stack.Screen options={{ title: '', headerShown: process.env.EXPO_OS !== 'web' }} />
      <LinkChrome on>
        <View style={{ flexGrow: 1, justifyContent: loading && !offline ? undefined : 'center' }}>
          {offline ? (
            <OfflineMessage onRetry={retry} />
          ) : loading ? (
            <View style={{ padding: space.lg, gap: space.xl, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
              <View style={{ gap: space.sm }}>
                <Skeleton line="display" width="82%" />
                <Skeleton line="body" width="56%" row={1} />
              </View>
              <SkeletonRows lead="thumb" />
            </View>
          ) : (
            // Gone is no error: the friend, what happened, and the screen's one way on (owner, 2026-12-17).
            <Message icon="cheeky-blob" title={notFound.title} body={t('common.goneBody')} action={{ label: notFound.back, onPress: notFound.onBack, variant: 'filled' }} />
          )}
        </View>
      </LinkChrome>
    </ThemedView>
  );
}
