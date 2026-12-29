import { GlassView } from 'expo-glass-effect';
import { Link, Stack, useIsFocused, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { Children, createContext, Fragment, isValidElement, useCallback, useContext, useEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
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
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { WithAppBanner } from '@/components/app-banner';
import { LinkFoot, useLinkFrame } from '@/components/link-frame';
import { cardSurface } from '@/components/card';
import { useLargeText } from '@/components/card-frame';
import { IconButton } from '@/components/icon-button';
import { useColumnHeader } from '@/components/page';
import { PageMenu, type PageMenuItem } from '@/components/page-menu';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Fab, FloatingToolbar } from '@/components/fab';
import { Icon } from '@/components/icon';
import { Touchable } from '@/components/touchable';
import { Media, ProofSticker, type Credit, type Kind } from '@/components/media';
import { addToPlan } from '@/utils/add-to-plan';
import type { Crop } from '@/utils/photo-fit';
import { useInPlan } from '@/utils/plan-tray';
import { DetailState, OfflineMessage, useOffline } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { slide, Swap, useHydrated } from '@/components/motion';
import { Skeleton, SkeletonRows } from '@/components/skeleton';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useToastClearance } from '@/components/toast';
import { ZoomHero } from '@/components/zoom-hero';
import { TipSpot } from '@/components/tip';
import { bump, count } from '@/utils/tips';
import { actionBarInset, colors, control, icons, detailArt, fab, detailHero, detailHeroMax, detailScrim, liquidGlass, MaxContentWidth, noBarTitle, parallax, radius, space, spring, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';

const os = process.env.EXPO_OS;

/**
 * Scrolls a `DetailPage` so a block of its content (y = its onLayout y among the page's blocks) sits a quarter screen down.
 * @use `useContext(DetailScroll)` in a block inside a `DetailPage` that has to bring itself into view (`LinkRail`).
 * @not Outside a `DetailPage`: the default does nothing. Pointing someone at a block on another kind of screen (`Spotlight`).
 */
export const DetailScroll = createContext<(y: number) => void>(() => {});

/**
 * The width of the desk pane a `DetailPage` sits in (wide web, beside a list): there it has no bar, no back button and
 * no app banner of its own, its ··· sits on the picture's corner, and the pane's width decides what the window's does on a full page.
 * @use Provided by the desk's pane (`Desk`, screens/desk) around an event or place screen.
 * @not On a pushed page or a phone: without it `DetailPage` is the full page.
 */
export const DetailPane = createContext<number | undefined>(undefined);

/**
 * Opens another event or place from inside an event or place screen (an event's venue, a place's events): a pushed page,
 * and in the desk's pane the next pick, in the address like a pick from the list (`?e=`, `?p=`), so the list stays.
 */
export function useOpenDetail() {
  const pane = useContext(DetailPane);
  const router = useRouter();
  return (kind: 'e' | 'p', id: string) =>
    pane === undefined ? router.push({ pathname: kind === 'e' ? '/e/[id]' : '/p/[id]', params: { id } }) : router.setParams({ e: undefined, p: undefined, [kind]: id } as object);
}

/**
 * The page of one event or one place (owner, 2026-11-26). Same skeleton for both, so the eye learns it once:
 * picture edge to edge with the back button over it → title and the one line that decides → the quick actions
 * (`DetailActions`) → deal → the chapters (`DetailChapter`), in the order a person decides → the small print. The one filled action sits in `bar`, pinned at the bottom, always in reach.
 *
 * `hero`: the picture (a `Media`); without one the page is a plain pushed page. It drifts a little slower than the
 * page (`parallax`); `still` turns that off (Reduce Motion does too). `sticker` sits on the picture, outside the
 * moving layer. `onDoubleTap` (save) turns on the picture's gestures: pinch to zoom, double tap (`ZoomHero`).
 *
 * `head`: the title block. With `tint` (the category's soft colour, owner 2026-11-27) it sits on that colour with ink
 * text, rounded at the bottom, and the picture fades into it; the colour ends before the page's first section.
 * @use The page of one event or one place, and a page that reads as part of one (the round page `/r/<id>`).
 * @not Any other pushed page (`Page`). A tab root (`TitledScreen`). A sheet (`Sheet`). A hero, a back button over a picture or a pinned bottom bar built in a screen.
 * @limit `bar`: one filled button and at most two icon buttons. At most one or two `editorial` headers; facts are `ListRow`s with one action each. It mounts the app banner and the toast clearance itself.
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
  /** For back labels and the web tab, and the bar's title once the picture has scrolled away. */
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
  const framed = useLinkFrame();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const pane = useContext(DetailPane);
  const { width: windowWidth, height: screen } = useWindowDimensions();
  // After hydration: the server knows no window, and hydration never corrects a style that differs from its HTML.
  const hydrated = useHydrated();
  const width = pane ?? (hydrated ? windowWidth : 0);
  // Web, wider than the column: the picture is a rounded block of the column, inset like the cards below it.
  const wide = os === 'web' && width > MaxContentWidth;
  const [banner, setBanner] = useState(0);
  const headerHeight = useHeaderHeight();
  const columnHeader = useColumnHeader();
  // First frame: one button row, so the end of the page doesn't jump once the bar is measured (Android: the floating toolbar's line).
  const [barHeight, setBarHeight] = useState(bar ? (os === 'android' ? fab.toolbar + space.lg : control.md + space.sm * 2) + insets.bottom : 0);
  // Toasts sit above the action bar, never on its buttons (the bar's height counts the home indicator; the toast adds it itself).
  useToastClearance(Math.max(0, barHeight - insets.bottom));
  // Pages with a picture seen so far, counted once per page, for the double-tap tip.
  const [pictures] = useState(() => (hero && onDoubleTap ? count('doubleTap') + 1 : 0));
  useEffect(() => {
    if (pictures) bump('doubleTap');
  }, [pictures]);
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
  // The buttons over the picture get a bar under them once the picture has scrolled away, so the title never slides
  // under the status bar or between bare buttons (M3 top app bar on scroll; iOS: the canvas, as under a native bar).
  // It slides down on a spring with the page's name in it (owner, 2026-12-08); Reduce Motion: it fades.
  // Web: the bar sits under the app banner, which the header also clears.
  const appBar = headerHeight - banner;
  const heroEnd = useDerivedValue(() => height.get() + (wide ? space.lg : 0) - appBar);
  const shown = useSharedValue(0);
  const barStyle = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, shown.get()));
    return { opacity: k, transform: [{ translateY: reduce ? 0 : (k - 1) * appBar }] };
  });
  // The name follows the bar: it lands a moment after it.
  const barTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(shown.get(), [0.5, 1], [0, 1], 'clamp'),
    transform: [{ translateY: reduce ? 0 : interpolate(shown.get(), [0, 1], [-space.md, 0], 'clamp') }],
  }));
  // Over the picture the status bar takes its contrast (brand art is the same in both schemes, a photo has the scrim);
  // under the bar it follows the scheme.
  const [underBar, setUnderBar] = useState(false);
  useAnimatedReaction(
    // Not before the picture is measured: its end would be above the top.
    () => height.get() > 0 && scrollY.get() > heroEnd.get(),
    (now, before) => {
      if (now === before) return;
      shown.set(withSpring(now ? 1 : 0, spring.default));
      if (os !== 'web') scheduleOnRN(setUnderBar, now);
    },
  );
  // Web: the buttons keep to the column (inside the picture's corner once it is inset), clear of the banner.
  const side = Math.max(0, (width - MaxContentWidth) / 2) + (wide ? space.lg + space.sm : space.md);
  const webHeader = os === 'web' ? { headerStatusBarHeight: banner + (wide ? space.lg : 0), headerLeftContainerStyle: { paddingStart: side }, headerRightContainerStyle: { paddingEnd: side } } : {};

  const inPane = pane !== undefined;
  // In a pane the list's screen keeps its own bar options and its banner.
  const Frame = inPane ? PaneFrame : WithAppBanner;

  return (
    <ThemedView style={{ flex: 1 }}>
      {inPane ? null : (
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
                // Opened cold from a link (web): `LinkTop` is the way home, so no back button over the picture.
                headerLeft: () => (framed ? null : <IconButton icon="back" label={t('common.goBack')} background={colors.surfaceRaised} onPress={goBack} />),
              }),
            }),
          }}
        />
      )}
      {os !== 'web' && hero && focused && !underBar ? <StatusBar style={art === 'light' ? 'dark' : 'light'} /> : null}
      {menu?.length ? (
        inPane ? (
          // Where the bar's button sits on the full page: the column's top end corner.
          <View style={{ position: 'absolute', zIndex: 1, top: (wide ? space.lg : 0) + space.sm, right: side }}>
            <PageMenu items={menu} onMedia={!!hero} inline />
          </View>
        ) : (
          <PageMenu items={menu} onMedia={!!hero} />
        )
      ) : null}
      <Frame onHeight={setBanner}>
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
            <ZoomHero onDoubleTap={onDoubleTap}>
              {/* iOS: the card's picture zooms into this one. */}
              <Link.AppleZoomTarget>
                <View
                  style={[
                    { overflow: 'hidden' },
                    // A short or wide window keeps the title on the first screen: the picture is cropped around its middle.
                    os === 'ios' ? null : { maxHeight: os === 'web' ? (`${detailHeroMax * 100}vh` as `${number}%`) : screen * detailHeroMax, justifyContent: 'center' },
                    wide ? { marginTop: space.lg, marginHorizontal: space.lg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl } : null,
                  ]}
                  onLayout={(e) => {
                    height.set(e.nativeEvent.layout.height);
                    heroHeight.current = e.nativeEvent.layout.height;
                  }}>
                  <Animated.View style={drift}>{hero}</Animated.View>
                  {/* A photo: a short dark fade under the status bar's white text (brand art has no busy top). */}
                  {art ? null : <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + space.xl, backgroundImage: detailScrim } as ViewStyle} />}
                  {/* The picture fades into the title block's colour, so the two read as one piece. RN draws CSS gradients
                      natively since 0.80; the type still lacks them. Clear over the upper part, so the photo is not hazed. */}
                  {/* Android, web: not over ink art (places), where ink fading into a pastel only makes a muddy band. */}
                  {tint && (os === 'ios' || art !== 'dark') ? (
                    <View
                      pointerEvents="none"
                      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', backgroundImage: `linear-gradient(to bottom, ${tint}00, ${tint}00 30%, ${tint})` } as ViewStyle}
                    />
                  ) : null}
                  {/* From the second page with a picture: "double-tap to save" points at it, once. Anchored low on the
                      picture with the bubble above, so it covers the photo it is about, never the title under it. */}
                  <TipSpot
                    tip="doubleTap"
                    symbol="hand.tap"
                    when={!!onDoubleTap && pictures >= 2 && os !== 'web'}
                    arrowEdge="bottom"
                    style={{ position: 'absolute', left: 0, right: 0, bottom: space.xxl, height: 1 }}>
                    {null}
                  </TipSpot>
                  {sticker ? <View style={{ position: 'absolute', left: space.lg, bottom: space.md, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>{sticker}</View> : null}
                </View>
              </Link.AppleZoomTarget>
            </ZoomHero>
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
          <LinkFoot next={!bar} padded />
        </Animated.ScrollView>
        {hero && !inPane ? (
          <Animated.View
            pointerEvents="none"
            // The page's h1 is the title block; this is the same words again.
            aria-hidden
            style={[
              {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: appBar,
                paddingTop: insets.top + (wide ? space.lg : 0),
                // Clear of the back button and the menu.
                paddingHorizontal: (os === 'web' ? side : space.md) + control.md + space.md,
                justifyContent: 'center',
                alignItems: os === 'ios' ? 'center' : 'flex-start',
                backgroundColor: os === 'ios' ? colors.background : colors.surface,
              },
              barStyle,
            ]}>
            <Animated.View style={barTitleStyle}>
              <ThemedText variant="title" numberOfLines={1}>
                {title}
              </ThemedText>
            </Animated.View>
          </Animated.View>
        ) : null}
        {bar ? (
          <View pointerEvents="box-none" onLayout={(e) => setBarHeight(Math.ceil(e.nativeEvent.layout.height))} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <ActionBar bottom={insets.bottom}>{bar}</ActionBar>
          </View>
        ) : null}
      </Frame>
    </ThemedView>
  );
}

// `WithAppBanner`'s place in a pane: the children alone.
const PaneFrame = ({ children }: { children: ReactNode; onHeight?: (height: number) => void }) => children;

/**
 * The pinned action bar: one filled button (flex 1) and at most two icon buttons. Each platform's own bar, like the
 * pinned title of a tab root: a floating Liquid Glass capsule on iOS (solid before iOS 26), on Android the M3 Expressive
 * floating toolbar with the icon buttons and the filled button as an extended FAB beside it, a solid one over a hairline
 * on web. On iOS it is one of the screen's floating glass controls (PLATFORMS.md "Liquid Glass rules").
 * @use The pinned bar of a page that is not a `DetailPage` but has one main action over a scrolling list (the surprise screen's "Das machen wir"): the caller pins it to the bottom edge and passes the inset as `bottom`.
 * @not On a `DetailPage` (pass `bar`). A tab root (the plan tray). A second bar on one screen. Buttons at the end of a list (`Button` in content).
 * @limit One filled `Button` (flex 1) and at most two quiet ones; on Android the quiet ones are `IconButton`s. One per screen: it counts as the screen's filled control.
 */
export function ActionBar({ bottom, children }: { bottom: number; children: ReactNode }) {
  const { main, quiet } = os === 'android' ? splitBar(children) : { main: undefined, quiet: [] };
  if (main) {
    const p = main.props;
    return (
      <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: bottom + space.lg }}>
        {quiet.length ? <FloatingToolbar>{Children.toArray(quiet)}</FloatingToolbar> : <View />}
        <Fab icon={p.icon} label={p.label} onPress={p.onPress} busy={p.busy} disabled={p.disabled} accessibilityLabel={p.accessibilityLabel} accessibilityState={p.accessibilityState} />
      </View>
    );
  }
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
  // Android without a filled button: the M3 bottom app bar's container (a tone above the page); web: the page's own colour over a hairline. Solid, so nothing shows through.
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


/**
 * The plan in the bar of an event or place page, beside `main` (a deal, a giveaway) as an icon, else as the one filled
 * button. A hook that returns the buttons, not a component: `splitBar` has to see them.
 */
export function usePlanBar(id: string, kind: 'place' | undefined, main: { icon: keyof typeof icons; label: string; onPress?: () => void; busy?: boolean } | null) {
  const brand = useBrand();
  const inPlan = useInPlan(id);
  const icon = inPlan ? 'inPlan' : 'addToPlan';
  const label = t(inPlan ? 'plan.inPlan' : 'plan.add');
  const toggle = () => addToPlan(id, kind);
  return main ? (
    <>
      <Button icon={main.icon} label={main.label} style={{ flex: 1 }} onPress={main.onPress} busy={main.busy} />
      <IconButton icon={icon} label={label} iconSize="body" color={inPlan ? brand.selected : undefined} accessibilityState={{ checked: inPlan }} onPress={toggle} />
    </>
  ) : (
    <Button icon={icon} label={label} accessibilityState={{ checked: inPlan }} style={{ flex: 1 }} onPress={toggle} />
  );
}

/**
 * Android: the bar's filled `Button` (its main action) and the rest. Screens pass the bar as plain buttons for every
 * platform; this reads the filled one's props for the `Fab`, so they keep one bar. Fragments are opened.
 */
function splitBar(bar: ReactNode) {
  const all: ReactNode[] = [];
  const open = (node: ReactNode) =>
    Children.forEach(node, (c) => (isValidElement<{ children?: ReactNode }>(c) && c.type === Fragment ? open(c.props.children) : c != null && c !== false && all.push(c)));
  open(bar);
  const main = all.find((c): c is ReactElement<ComponentProps<typeof Button>> => isValidElement(c) && c.type === Button && ((c.props as ComponentProps<typeof Button>).variant ?? 'filled') === 'filled');
  return { main, quiet: all.filter((c) => c !== main) };
}

/**
 * While the page loads: the picture's room, the title, the deciding line, the first rows. Offline for too long, the
 * error takes the place of the rows.
 * @use The loading state of a page built on `DetailPage` (event, place, round).
 * @not Loading on any other screen (`Skeleton` shaped like that screen's content). An entry that is gone (`DetailMissing`).
 */
export function DetailSkeleton() {
  // Without a photo there is no scrim: the status bar reads on the grey block itself.
  const art = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { offline, retry } = useOffline(true);
  if (offline) {
    return (
      <DetailPage title="">
        <OfflineMessage onRetry={retry} />
      </DetailPage>
    );
  }
  return (
    <DetailPage
      title=""
      still
      art={art}
      hero={<Skeleton aspect={detailHero} corner={0} />}
      head={
        // The title block that continues the picture, in a neutral colour: which category it is comes with the entry.
        <View style={{ gap: space.sm, margin: -space.lg, marginBottom: 0, padding: space.lg, paddingBottom: space.xl, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface }}>
          <Skeleton line="subhead" width="38%" />
          <Skeleton line="display" width="86%" row={1} />
          <Skeleton line="display" width="52%" row={2} />
          <Skeleton line="headline" width="64%" row={3} />
        </View>
      }>
      {/* The quick actions, then the first group of facts. */}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flex: 1 }}>
            <Skeleton height={control.lg} corner={radius.lg} row={3 + i} />
          </View>
        ))}
      </View>
      <SkeletonRows />
    </DetailPage>
  );
}

/**
 * Above the title: what it is, in the card's words ("Kultur · Drinnen"), led by its social proof ("Neu") when it has
 * one. No kind pill: the page itself says event or place.
 * @use The first line of a `DetailPage`'s `head`, above the title: categories and setting.
 * @not A kind pill (`KindPill` is for cards). The proof `badge` on a page with a picture: there it is the `ProofSticker` on the picture. A quiet line above a row's title (`ListRow` `meta`).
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

/**
 * Under the title: the one line that decides ("Fr., 20:00 · ab 5 €", "Offen bis 2 · 12 Min. zu Fuß · €€").
 * @use The line under the title in a `DetailPage`'s `head`. Event: when and price. Place: open state, distance, price level.
 * @not A card's when-and-where line (`EventMeta`). A fact with an action (`ListRow`). A "we don't know": pass the part as null and it is left out.
 * @limit One per page. What it says is not repeated further down (distance, date).
 */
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
 * The quick actions of an event or place page (owner, 2026-12-09): one row of equal tiles right under the title block,
 * in fixed places on both pages: Route · Folgen · the one of its kind (event: Tickets, else Kalender; place: Website) ·
 * Teilen. The tiles share the width, so a missing one closes up and the order never changes; which ones show is
 * `pickActions` (src/utils/detail-actions.ts). Folgen lives here and nowhere else on the page.
 * @use The first block of a `DetailPage`'s content: two to four `DetailAction`s, picked with `pickActions`.
 * @not The page's main action (`DetailPage` `bar`). Facts with a line to read (`Section` + `ListRow`). A list of rare actions (the page's menu). Filters or choices (`Chip`).
 * @limit Four tiles at most, in the fixed order, one per page. Renders nothing without children. Largest text: two to a row.
 */
export function DetailActions({ children }: { children: ReactNode }) {
  if (Children.count(children) === 0) return null;
  // It glides when the title block above it grows. It wraps only at the largest text sizes, where a tile asks for half the row.
  return (
    <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {children}
    </Animated.View>
  );
}

/**
 * One tile of `DetailActions`: a filled icon over one word. `checked`: an on/off action in its on state ("Folge ich"):
 * the tile is picked, ink like every picked thing (BRAND.md "Picked is ink").
 * @use A child of `DetailActions`.
 * @not Anywhere else: a button is `Button`, an icon alone `IconButton`, a row `ListRow`.
 * @limit One word, two lines at most at large text. No haptic of its own: the action's owner gives it.
 */
export function DetailAction({ icon, label, onPress, checked, link }: { icon: keyof typeof icons; label: string; onPress: () => void; checked?: boolean; link?: boolean }) {
  const brand = useBrand();
  const large = useLargeText();
  return (
    <Touchable
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityLabel={label}
      accessibilityState={checked === undefined ? undefined : { checked }}
      onPress={onPress}
      style={[
        cardSurface,
        { flexGrow: 1, flexShrink: 1, flexBasis: large ? '40%' : 0, alignItems: 'center', justifyContent: 'center', gap: space.xs, minHeight: control.lg, paddingVertical: space.md, paddingHorizontal: space.sm },
        checked && { backgroundColor: brand.selected },
      ]}>
      <Icon name={icon} color={checked ? brand.onSelected : undefined} />
      <ThemedText variant="caption" numberOfLines={2} style={[{ textAlign: 'center' }, checked && { color: brand.onSelected }]}>
        {label}
      </ThemedText>
    </Touchable>
  );
}

/**
 * A chapter of an event or place page: a plain bold title over its blocks (owner, 2026-12-09: one header style, more
 * room between chapters than inside them; the quiet labels with a hairline of 2026-12-01 are gone). A chapter with
 * nothing to show is left out with its title.
 * @use The start of each part of a `DetailPage`'s content, before its blocks; only when one of them has something to show.
 * @not A titled block of a tab root or a menu page (`Block`). A header over grouped rows elsewhere (`SectionHeader`, `Section` `title`). The page's title (`PageTitle`). A divider between rows (`Section` draws its hairlines).
 * @limit Event and place pages. A few words, never a sentence. It is the page's only header level: no `editorial` or `group` header beside it (the way home and the rounds use it too). `accessory`: one small control for the chapter (the way home's moment).
 */
export function DetailChapter({ title, accessory }: { title: string; accessory?: ReactNode }) {
  return (
    // It glides when a block above it comes, goes or grows. Above: the page's gap and a step more; below: half of it.
    <Animated.View layout={slide} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md, marginBottom: -space.md }}>
      {/* Web: an <h2> under the page's title (react-native-web makes every header without a level an <h1>). */}
      <ThemedText variant="title" accessibilityRole="header" {...({ 'aria-level': 2 } as object)} style={{ flex: 1 }}>
        {title}
      </ThemedText>
      {accessory}
    </Animated.View>
  );
}

/**
 * The end of an event or place page: the small print close together, never spread over the page: checked on, the
 * source, photo and data credits, the owner's way in. Links in it are quiet text (`Button` plain), not rows.
 * @use The last block of an event or place page, and of the Pläne tab (the vote link, what an account adds).
 * @not The page's main action (`DetailPage` `bar`). Fact rows (`Section` + `ListRow` further up). Credits or a "checked on" line placed elsewhere on the page.
 * @limit One per page, last. No rows.
 */
export function DetailFooter({ children }: { children: ReactNode }) {
  return (
    // A line that arrives late (the claim link) pushes the rest: it glides.
    <Animated.View layout={slide} style={{ gap: space.xs, paddingHorizontal: space.xs }}>
      {children}
    </Animated.View>
  );
}

/**
 * A page's `hero` and `still`: the photo, or without one a short band of the category's brand art so the title is on the
 * first screen; none for `noImage`. `footerCredit`: the page's footer carries the full, linked credit (`PhotoCredit`), so
 * the photo gets no corner tag (it would sit under the fade and the stickers, and say it twice). Without it a stock photo
 * keeps its tag and stays still: the moving layer would crop the tag (as `LeadCard`).
 */
export function heroOf(
  kind: Kind,
  item: { _id: string; title?: string; name?: string; image: string | null; credit?: Credit | null; crop?: Crop | null; noImage: boolean; categories: string[] },
  footerCredit = false,
) {
  const tag = footerCredit ? null : item.credit;
  return {
    hero: item.noImage ? undefined : item.image ? (
      <Media image={item.image} alt={item.title ?? item.name} credit={tag} crop={item.crop} kind={kind} seed={item._id} categories={item.categories} aspect={detailHero} />
    ) : (
      <Media image={null} kind={kind} seed={item._id} categories={item.categories} aspect={detailArt} dot={false} popMark />
    ),
    still: !!item.image && !!tag,
    art: item.image ? undefined : kind === 'event' ? ('light' as const) : ('dark' as const),
  };
}

/** The picture's sticker: the social proof. The deal has its own section and the page's bar button (owner, 2026-12-01), no sticker. */
export const detailStickers = (proof: string | null | undefined) => (proof ? <ProofSticker label={proof} /> : null);

/**
 * "Abgesagt" in the eyebrow, with the reason when the organizer gave one.
 * @use In the `head` of a cancelled event's page, and of its round page.
 * @not An error or a note about an action (`StatusLine`). An entry that is gone (`DetailMissing`). Any other red text.
 */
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

/**
 * A page whose entry is gone (or still loading, with `loading`): the message and the way home.
 * @use The whole screen of a page for one entry that does not exist (any more): an event, a place, a list, an evening, a plan to vote on.
 * @not An empty list or an error inside a page that is there (`Message`, `ScreenMessage`). Offline (`OfflineMessage`). The loading state of an event or place page (`DetailSkeleton`).
 */
export function DetailMissing({ title, back, loading = false }: { title?: string; back?: string; loading?: boolean }) {
  const router = useRouter();
  return <DetailState loading={loading} notFound={{ title: title ?? t('common.notFound'), back: back ?? t('common.toFeed'), onBack: () => router.replace('/') }} />;
}
