import { GlassView } from 'expo-glass-effect';
import { Link, Stack, useIsFocused, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { createContext, useCallback, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useScrollViewOffset,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { WithAppBanner } from '@/components/app-banner';
import { IconButton } from '@/components/icon-button';
import { useColumnHeader } from '@/components/page';
import { PageMenu, type PageMenuItem } from '@/components/page-menu';
import { Badge } from '@/components/badge';
import { Icon } from '@/components/icon';
import { DealSticker, Media, ProofSticker, type Credit, type Kind } from '@/components/media';
import { DetailState } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { Section } from '@/components/form';
import { slide, Swap } from '@/components/motion';
import { Skeleton } from '@/components/skeleton';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useToastClearance } from '@/components/toast';
import { ZoomHero } from '@/components/zoom-hero';
import { TipSpot } from '@/components/tip';
import { bump } from '@/utils/tips';
import { actionBarInset, colors, control, detailArt, detailHero, detailHeroMax, liquidGlass, MaxContentWidth, noBarTitle, parallax, radius, space } from '@/constants/theme';
import { t } from '@/i18n';

const os = process.env.EXPO_OS;

/** Scrolls a `DetailPage` so a block of its content (y = its onLayout y among the page's blocks) sits a quarter screen down. */
export const DetailScroll = createContext<(y: number) => void>(() => {});

/**
 * The page of one event or one place (owner, 2026-11-26). Same skeleton for both, so the eye learns it once:
 * picture edge to edge with the back button over it → title and the one line that decides → deal → facts as rows,
 * each with its own action → the rest. The one filled action sits in `bar`, pinned at the bottom, always in reach.
 *
 * `hero`: the picture (a `Media`); without one the page is a plain pushed page. It drifts a little slower than the
 * page (`parallax`); `still` turns that off (Reduce Motion does too). `sticker` sits on the picture, outside the
 * moving layer. `onDoubleTap` (save) turns on the picture's gestures: pinch to zoom, double tap (`ZoomHero`).
 *
 * `head`: the title block. With `tint` (the category's soft colour, owner 2026-11-27) it sits on that colour with ink
 * text, rounded at the bottom, and the picture fades into it; the colour ends before the page's first section.
 */
export function DetailPage({
  title,
  hero,
  still,
  art,
  sticker,
  onDoubleTap,
  bar,
  head,
  tint,
  menu,
  children,
}: {
  /** For back labels and the web tab; the bar itself shows no title. */
  title: string;
  hero?: ReactNode;
  still?: boolean;
  /** The picture is brand art, the same in both schemes: light (events, soft ground) or dark (places, ink ground). */
  art?: 'light' | 'dark';
  sticker?: ReactNode;
  onDoubleTap?: () => void;
  bar?: ReactNode;
  head?: ReactNode;
  tint?: string;
  /** The ··· menu at the top right (`PageMenu`). */
  menu?: PageMenuItem[];
  children: ReactNode;
}) {
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const { width, height: screen } = useWindowDimensions();
  // Web, wider than the column: the picture is a rounded block of the column, inset like the cards below it.
  const wide = os === 'web' && width > MaxContentWidth;
  const [banner, setBanner] = useState(0);
  const headerHeight = useHeaderHeight();
  const columnHeader = useColumnHeader();
  // First frame: one button row, so the end of the page doesn't jump once the bar is measured.
  const [barHeight, setBarHeight] = useState(bar ? control.md + space.sm * 2 + insets.bottom : 0);
  // Toasts sit above the action bar, never on its buttons (the bar's height counts the home indicator; the toast adds it itself).
  useToastClearance(Math.max(0, barHeight - insets.bottom));
  // Pages with a picture seen so far, counted once per page, for the double-tap tip.
  const [pictures] = useState(() => (hero && onDoubleTap ? bump('doubleTap') : 0));
  const ref = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(ref);
  const height = useSharedValue(0);
  const heroHeight = useRef(0);
  const headHeight = useRef(0);
  const scrollTo = useCallback(
    (y: number) => ref.current?.scrollTo({ y: Math.max(0, heroHeight.current + headHeight.current + y - screen / 4), animated: true }),
    [ref, screen],
  );
  const fixed = reduce || still;
  const drift = useAnimatedStyle(() => {
    if (fixed) return {};
    // The picture is drawn `scale` times too large; it may travel as far as that extra room, never further.
    const room = (height.get() * (parallax.scale - 1)) / 2;
    return { transform: [{ translateY: interpolate(scrollY.get() * parallax.factor, [-room, room], [-room, room], 'clamp') }, { scale: parallax.scale }] };
  });
  // Android and web: the buttons over the picture get a top app bar under them once the picture has scrolled away, so
  // the title never slides under bare buttons (M3 top app bar on scroll). Scroll-linked, so Reduce Motion keeps it.
  // Web: the bar sits under the app banner, which the header also clears.
  const appBar = headerHeight - banner;
  const heroEnd = useDerivedValue(() => height.get() + (wide ? space.lg : 0) - appBar);
  const barStyle = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), [heroEnd.get() - space.xl, heroEnd.get()], [0, 1], 'clamp') }));
  // Android: over brand art (the same in both schemes) the status bar takes the art's contrast; under the bar it follows the scheme.
  const [underBar, setUnderBar] = useState(false);
  useAnimatedReaction(
    () => os === 'android' && scrollY.get() > heroEnd.get(),
    (now, before) => {
      if (now !== before) scheduleOnRN(setUnderBar, now);
    },
  );
  // Web: the buttons keep to the column (inside the picture's corner once it is inset), clear of the banner.
  const side = Math.max(0, (width - MaxContentWidth) / 2) + (wide ? space.lg + space.sm : space.md);
  const webHeader = os === 'web' ? { headerStatusBarHeight: banner + (wide ? space.lg : 0), headerLeftContainerStyle: { paddingStart: side }, headerRightContainerStyle: { paddingEnd: side } } : {};

  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title,
          headerTitle: noBarTitle,
          ...(!hero && columnHeader),
          ...(hero && {
            headerTransparent: true,
            ...(webHeader as object),
            // iOS 26 draws the back button on glass, readable over any picture. Everywhere else it gets a solid disc.
            ...(!liquidGlass && {
              headerBackVisible: false,
              headerLeft: () => (
                <IconButton icon="back" label={t('common.goBack')} background={colors.surfaceRaised} onPress={goBack} />
              ),
            }),
          }),
        }}
      />
      {os === 'android' && hero && art && focused && !underBar ? <StatusBar style={art === 'light' ? 'dark' : 'light'} /> : null}
      {menu?.length ? <PageMenu items={menu} onMedia={!!hero} /> : null}
      <WithAppBanner onHeight={setBanner}>
        <Animated.ScrollView
          ref={ref}
          // With a picture the page starts at the very top, under the status bar and the back button.
          contentInsetAdjustmentBehavior={hero ? 'never' : 'automatic'}
          contentContainerStyle={{
            // Android draws edge to edge: without the bar the end still clears the navigation bar (iOS adds it itself).
            paddingBottom: (bar ? barHeight : os === 'ios' ? 0 : insets.bottom) + space.xl,
            width: '100%',
            maxWidth: MaxContentWidth,
            alignSelf: 'center',
          }}>
          {hero ? (
            // From the second page with a picture: "double-tap to save" points at it, once.
            <TipSpot tip="doubleTap" symbol="hand.tap" when={!!onDoubleTap && pictures >= 2 && process.env.EXPO_OS !== 'web'} style={{ zIndex: 1 }}>
              <ZoomHero onDoubleTap={onDoubleTap}>
                {/* iOS: the card's picture zooms into this one. */}
                <Link.AppleZoomTarget>
                  <View
                    style={[
                      { overflow: 'hidden' },
                      // A short or wide window keeps the title on the first screen: the picture is cropped around its middle.
                      os === 'ios' ? null : { maxHeight: screen * detailHeroMax, justifyContent: 'center' },
                      wide ? { marginTop: space.lg, marginHorizontal: space.lg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl } : null,
                    ]}
                    onLayout={(e) => {
                      height.set(e.nativeEvent.layout.height);
                      heroHeight.current = e.nativeEvent.layout.height;
                    }}>
                    <Animated.View style={drift}>{hero}</Animated.View>
                    {/* The picture fades into the title block's colour, so the two read as one piece. RN draws CSS gradients
                        natively since 0.80; the type still lacks them. */}
                    {/* Android, web: not over ink art (places), where ink fading into a pastel only makes a muddy band. */}
                    {tint && (os === 'ios' || art !== 'dark') ? (
                      <View
                        pointerEvents="none"
                        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', backgroundImage: `linear-gradient(to bottom, ${tint}00, ${tint})` } as ViewStyle}
                      />
                    ) : null}
                    {sticker ? <View style={{ position: 'absolute', left: space.lg, bottom: space.md, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>{sticker}</View> : null}
                  </View>
                </Link.AppleZoomTarget>
              </ZoomHero>
            </TipSpot>
          ) : null}
          {head ? (
            <OnSoft.Provider value={!!tint}>
              {/* A line that arrives late (the crew's signal, the distance) grows the block on a spring, never with a jump. */}
              <Animated.View
                layout={slide}
                onLayout={(e) => (headHeight.current = e.nativeEvent.layout.height)}
                style={
                  tint
                    ? {
                        backgroundColor: tint,
                        padding: space.lg,
                        paddingBottom: space.xl,
                        borderRadius: radius.xl,
                        borderCurve: 'continuous',
                        // Under a picture it continues it: square on top. Alone it is a block of its own.
                        ...(hero ? { borderTopLeftRadius: 0, borderTopRightRadius: 0, ...(wide && { marginHorizontal: space.lg }) } : { marginHorizontal: space.lg, marginTop: space.lg }),
                      }
                    : { paddingHorizontal: space.lg, paddingTop: space.lg }
                }>
                {head}
              </Animated.View>
            </OnSoft.Provider>
          ) : null}
          <DetailScroll.Provider value={scrollTo}>
            {/* One piece: when the title block grows, the whole page under it glides down. Each block glides by itself
                when one above it comes, goes or grows (its own root has `layout={slide}`). */}
            <Animated.View layout={slide} style={{ padding: space.lg, gap: space.xl }}>
              {children}
            </Animated.View>
          </DetailScroll.Provider>
        </Animated.ScrollView>
        {hero && os !== 'ios' ? (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: appBar, backgroundColor: colors.surface }, barStyle]} />
        ) : null}
        {bar ? (
          <View pointerEvents="box-none" onLayout={(e) => setBarHeight(Math.ceil(e.nativeEvent.layout.height))} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <ActionBar bottom={insets.bottom}>{bar}</ActionBar>
          </View>
        ) : null}
      </WithAppBanner>
    </ThemedView>
  );
}

/**
 * The pinned action bar: one filled button (flex 1) and at most two icon buttons. Each platform's own bar, like the
 * pinned title of a tab root: a floating Liquid Glass capsule on iOS (solid before iOS 26), a solid docked bar on
 * Android (the M3 bottom app bar), a solid one over a hairline on web. On iOS it is one of the screen's floating glass
 * controls (PLATFORMS.md "Liquid Glass rules").
 */
function ActionBar({ bottom, children }: { bottom: number; children: ReactNode }) {
  const row = <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>{children}</View>;
  if (os === 'ios') {
    // No overflow or opacity on the glass or around it.
    const panel = { padding: space.sm, borderRadius: radius.full } as const;
    return (
      <View pointerEvents="box-none" style={{ paddingHorizontal: actionBarInset, paddingBottom: Math.max(bottom, space.sm) }}>
        {liquidGlass ? <GlassView style={panel}>{row}</GlassView> : <View style={[panel, { backgroundColor: colors.surfaceRaised }]}>{row}</View>}
      </View>
    );
  }
  // Android: the M3 bottom app bar's container (a tone above the page); web: the page's own colour over a hairline. Solid, so nothing shows through.
  return (
    <View
      style={[
        { paddingTop: space.sm, paddingBottom: bottom + space.sm, paddingHorizontal: space.lg },
        os === 'web' ? { backgroundColor: colors.background, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator } : { backgroundColor: colors.surface },
      ]}>
      {row}
    </View>
  );
}

/** While the page loads: the picture's room, the title, the deciding line, the first rows. */
export function DetailSkeleton() {
  return (
    <DetailPage title="" still hero={<View style={{ aspectRatio: detailHero, backgroundColor: colors.fill }} />}>
      <View style={{ gap: space.md }}>
        <Skeleton width="30%" height={space.lg} />
        <Skeleton width="80%" height={space.xxl} />
        <Skeleton width="55%" height={space.lg} />
      </View>
      <Skeleton height={space.xxxl * 2} />
    </DetailPage>
  );
}

/**
 * Above the title: what it is, in the card's words ("Kultur · Drinnen"), led by its social proof ("Neu") when it has
 * one. No kind pill: the page itself says event or place.
 */
export function DetailEyebrow({ badge, words }: { badge?: string | null; words: string[] }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {badge ? <Badge label={badge} /> : null}
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} style={{ flex: 1 }}>
        {words.join(' · ')}
      </ThemedText>
    </View>
  );
}

/** Under the title: the one line that decides ("Fr., 20:00 · ab 5 €", "Offen bis 2 · 12 Min. zu Fuß · €€"). */
export function DecisionLine({ parts }: { parts: (string | null | undefined | false)[] }) {
  const text = parts.filter(Boolean).join(' · ');
  // The distance arrives, the hours tick over: the line cross-fades instead of jumping.
  return (
    <Swap id={text}>
      <ThemedText variant="title" selectable style={{ fontVariant: ['tabular-nums'] }}>
        {text}
      </ThemedText>
    </Swap>
  );
}

/**
 * The end of an event or place page: the quiet actions as one group of rows (claim, report, source), then the small
 * print (checked on, photo and data credits) close together, never spread over the page.
 */
export function DetailFooter({ rows, notes }: { rows: ReactNode[]; notes: ReactNode }) {
  return (
    <Animated.View layout={slide} style={{ gap: space.md }}>
      {rows.some(Boolean) ? <Section>{rows}</Section> : null}
      {/* A row that arrives late (the claim row) pushes the small print: it glides. */}
      <Animated.View layout={slide} style={{ gap: space.xs, paddingHorizontal: space.xs }}>
        {notes}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * A page's `hero` and `still`: the photo, or without one a short band of the category's brand art so the title is on the
 * first screen; none for `noImage`. A stock photo stays still: the moving layer would crop its credit tag (as `LeadCard`).
 */
export function heroOf(kind: Kind, item: { _id: string; title?: string; name?: string; image: string | null; credit?: Credit | null; noImage: boolean; categories: string[] }) {
  return {
    hero: item.noImage ? undefined : item.image ? (
      <Media image={item.image} alt={item.title ?? item.name} credit={item.credit} kind={kind} seed={item._id} categories={item.categories} aspect={detailHero} />
    ) : (
      <Media image={null} kind={kind} seed={item._id} categories={item.categories} aspect={detailArt} dot={false} popMark />
    ),
    still: !!item.image && !!item.credit,
    art: item.image ? undefined : kind === 'event' ? ('light' as const) : ('dark' as const),
  };
}

/** The picture's stickers: the social proof and the deal's smallest group. Null without either. */
export const detailStickers = (proof: string | null | undefined, tier: { minGroupSize: number } | undefined) =>
  proof || tier ? (
    <>
      {proof ? <ProofSticker label={proof} /> : null}
      {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
    </>
  ) : null;

/** "Abgesagt" in the eyebrow, with the reason when the organizer gave one. */
export function CancelledLine({ reason }: { reason?: string | null }) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <Icon name="cancelled" size="inline" color={colors.destructive} />
        <ThemedText variant="label" tone="destructive">
          {t('event.cancelled')}
        </ThemedText>
      </View>
      {reason ? (
        <ThemedText variant="subhead" tone="secondaryLabel" selectable>
          {reason}
        </ThemedText>
      ) : null}
    </>
  );
}

/** A page whose entry is gone (or still loading, with `loading`): the message and the way home. */
export function DetailMissing({ title, back, loading = false }: { title?: string; back?: string; loading?: boolean }) {
  const router = useRouter();
  return <DetailState loading={loading} notFound={{ title: title ?? t('common.notFound'), back: back ?? t('common.back'), onBack: () => router.replace('/') }} />;
}
