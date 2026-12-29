import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BottomSheet } from '@expo/ui';
import { BackHandler, Keyboard, ScrollView, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { Masked } from '@/components/scroll-hint';
import { SheetModal } from '@/components/sheet-modal';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { colors, liquidGlass, MaxContentWidth, radius, sheetFrame, space, WideBreakpoint } from '@/constants/theme';
import { t } from '@/i18n';
import { titleVariant } from '@/utils/title-fit';

import { titleBreak } from './screen-title';

const os = process.env.EXPO_OS;
/** How far a tall sheet's content runs out softly at the scroller's two ends (owner, 2026-12-15: never simply cut off). */
const FADE = space.xl;
/** iOS: the scroller's soft ends as a real alpha mask, as the sheet is glass and has no colour to fade to (`EdgeMask`). */
const softEnds = (
  <View style={{ flex: 1 }}>
    <View style={{ height: FADE, backgroundImage: 'linear-gradient(to top, black, transparent)' }} />
    {/* design-ok: a mask, where black means opaque, not a colour */}
    <View style={{ flex: 1, backgroundColor: 'black' }} />
    <View style={{ height: FADE, backgroundImage: 'linear-gradient(to bottom, black, transparent)' }} />
  </View>
);

/** Back, or home when there is nothing to go back to (a page opened directly on web, a deep link). */
export function useGoBack() {
  const router = useRouter();
  // Stable, so an effect may depend on it (auth/app.tsx steps back once on mount).
  return useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);
}

/** Android: how much of the screen the keyboard takes (0 while it is closed); 0 elsewhere. */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (os !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/**
 * The body of every sheet (COMPONENTS.md "Sheet"), in a sheet route (`sheetScreenOptions`) or an `@expo/ui` BottomSheet.
 * Slots, always in this order: hero → title + one line → the one main thing (children) → status → actions → fine print.
 * `ask` (default): we need something from you. Left-aligned, no hero.
 * `moment`: something just happened. Centred, hero on top.
 * No Cancel button: swiping down is cancel. Web has no swipe, so it gets the close button. `closable`: the close button
 * on iOS and Android too, for the one sheet that stays open over a live page (the map's Place preview), where nothing
 * else on screen says how it goes away.
 * A sheet with steps hands `onBack` on every step but its first: the back button at the top left, and Android's back
 * key, then lead one step back instead of closing (owner, 2026-12-15).
 * The title steps down a size until it fits one line, and a title of two lines breaks into even ones (`titleBreak`).
 * iOS: no ScrollView while the sheet fits, it would collapse the measured height of a fit-to-content sheet. A sheet
 * that grows past the screen (many options, large text) takes the screen's height instead and scrolls everything above
 * its actions, which stay pinned: nothing is ever cut off out of reach. Android and web routes: the sheet
 * draws its own frame (M3 handle, system bar insets; web: scrim and card), never grows past the screen and the keyboard,
 * and scrolls everything above the actions, so the main button stays in reach at any text size.
 * @use The whole body of a sheet route (its screen uses `sheetScreenOptions`), or of a `SheetHost` in the dashboard. One per sheet.
 * @not A sheet body laid out by hand. A confirm for delete, remove or cancel (`confirm()`). A native alert or a centred custom dialog. A long form with a keyboard (a pushed `Page`). "Saved" feedback (`useToast()`).
 * @limit Actions: one filled primary, at most one quiet alternative, destructive last as red text, never two equal buttons side by side. No Cancel or "Später" button. Errors go in `status`, not in a `StatusLine` of your own. No `ScrollView` inside on iOS. `art` (`ask` only): a small picture beside the title and its line, the thing the sheet is about (a film's poster); with `titleLines` a title that still does not fit is cut. `aside`: the live result beside the sheet at the desk and nothing else (as `FormScreen`'s); a phone leaves it out.
 */
export function Sheet({
  kind = 'ask',
  hero,
  title,
  body,
  children,
  status,
  actions,
  footnote,
  onClose,
  closable,
  onBack,
  art,
  titleLines,
  grows,
  aside,
}: {
  kind?: 'ask' | 'moment';
  /** `moment` only: the hand, the logo, a sticker. */
  hero?: ReactNode;
  title: string;
  /** The one line under the title. A node (text with highlighted parts) sits in the same place but doesn't cross-fade: it animates itself. */
  body?: string | ReactNode;
  children?: ReactNode;
  /** How the action went. Its line is always reserved, so the sheet never jumps. Omit on sheets with nothing to report. */
  status?: { text?: string; error?: boolean };
  /** A later step of a sheet with steps: one step back. The first step leaves it out. */
  onBack?: () => void;
  /** One filled primary first, at most one quiet alternative, destructive last as red text. */
  actions?: ReactNode;
  footnote?: string;
  /** Inside a BottomSheet (not a route): what the web close button does. Routes close themselves. */
  onClose?: () => void;
  /** The close button on iOS and Android as well: only for a sheet that stays open over a live page. */
  closable?: boolean;
  /** `ask` only: a small picture beside the title and its line (a film's poster), the thing the sheet is about. */
  art?: ReactNode;
  /** Cut the title to this many lines once it has stepped down (a name that may be long). */
  titleLines?: number;
  /**
   * The sheet holds a text that grows while it is written (a mail): iOS takes the screen's height and its scroller
   * from the start. Turning tall mid-word mounts the content again, and the field loses its keyboard.
   */
  grows?: boolean;
  /** Web, wide windows only: a second column with what comes of it (how guests will see the page). */
  aside?: ReactNode;
}) {
  const back = useGoBack();
  const close = onClose ?? back;
  const centred = kind === 'moment';
  // A route on Android or web (not inside a BottomSheet, which brings its own frame).
  const framed = os !== 'ios' && !onClose;
  // Android's back key takes the step back too, before it closes the sheet.
  useEffect(() => {
    if (!onBack) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (onBack(), true));
    return () => sub.remove();
  }, [onBack]);
  // A cut title keeps one line: the web's balanced wrapping would undo the cut (`text-wrap` sets wrapping back on).
  const breaks = titleLines ? {} : titleBreak();
  const side = !centred && !!art;
  const backButton = onBack ? <IconButton icon="back" label={t('common.goBack')} onPress={onBack} style={{ alignSelf: 'flex-start' }} /> : null;

  const closeButton =
    os === 'web' || closable ? <IconButton icon="close" label={t('common.close')} onPress={close} style={{ position: 'absolute', top: space.lg, right: space.lg, zIndex: 1 }} /> : null;
  const top = (
    <>
      {centred && hero ? <View style={{ alignItems: 'center' }}>{hero}</View> : null}
      <View style={[{ gap: space.sm, alignItems: centred ? 'center' : undefined, paddingRight: !centred && closeButton ? space.xxxl : 0 }, side && { flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
        {side ? art : null}
        <View style={side ? { flex: 1, gap: space.xs } : { gap: space.sm, alignItems: centred ? 'center' : undefined }}>
        {/* A sheet that moves on a step (asked → done) cross-fades its words in place. */}
        <Swap id={title}>
          <ThemedText variant={centred ? 'displaySmall' : titleVariant(title, 1)} accessibilityRole="header" aria-level={2} {...breaks} numberOfLines={titleLines} style={['style' in breaks && breaks.style, { textAlign: centred ? 'center' : 'left' }]}>
            {title}
          </ThemedText>
        </Swap>
        {typeof body === 'string' && body ? (
          <Swap id={body}>
            <ThemedText tone="secondaryLabel" style={{ textAlign: centred ? 'center' : 'left' }}>
              {body}
            </ThemedText>
          </Swap>
        ) : (
          body || null
        )}
        </View>
      </View>
      {children}
    </>
  );
  const bottom = actions || status || footnote ? (
    <>
      {actions || status ? (
        <View style={{ gap: space.sm }}>
          {status ? <StatusLine text={status.text} error={status.error} align={centred ? 'center' : 'left'} reserve /> : null}
          {actions}
        </View>
      ) : null}
      {footnote ? (
        <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center' }}>
          {footnote}
        </ThemedText>
      ) : null}
    </>
  ) : null;
  const parts = { top, bottom, closeButton, backButton };
  return framed ? <FramedSheet {...parts} title={title} close={close} aside={aside} /> : <NativeSheetBody {...parts} grows={grows} />;
}

/** What `Sheet` hands its two frames: everything above the actions, the actions with status and fine print, and the two buttons. */
type SheetParts = { top: ReactNode; bottom: ReactNode; closeButton: ReactNode; backButton: ReactNode };
const column = { gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' } as const;

/** The unframed sheet: on iOS, and inside a BottomSheet anywhere. The system draws the sheet around it. */
function NativeSheetBody({ top, bottom, closeButton, backButton, grows }: SheetParts & { grows?: boolean }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Taller than the screen can show. Stays until the content fits again by a margin (`fitsAgain`), so the sheet doesn't flip back and
  // forth around the limit; the content mounts again once when it turns (it moves into the scroller).
  const room = height - insets.top - sheetFrame.gap;
  const [turned, setTall] = useState(false);
  const tall = turned || !!grows;
  // Tall, and the content has become shorter than the scroller by a clear margin (a step with less on it, suggestions
  // gone): the sheet fits its content again, so no empty room stands between content and actions (owner, 2026-12-15).
  // The margin keeps it from flipping back and forth around the limit.
  const scroller = useRef({ view: 0, content: 0 });
  const fitsAgain = (size: Partial<{ view: number; content: number }>) => {
    Object.assign(scroller.current, size);
    const { view, content } = scroller.current;
    // Not while someone types: turning remounts the content, and the field would lose its keyboard.
    if (Keyboard.isVisible()) return;
    if (view > 0 && content > 0 && content < view - space.xxxl) {
      scroller.current = { view: 0, content: 0 };
      setTall(false);
    }
  };
  const measure = { onLayout: (e: LayoutChangeEvent) => fitsAgain({ view: e.nativeEvent.layout.height }), onContentSizeChange: (_: number, h: number) => fitsAgain({ content: h }) };
  // Typing is over: now the sheet may fit its content again.
  useEffect(() => {
    if (!tall) return;
    const sub = Keyboard.addListener('keyboardDidHide', () => fitsAgain({}));
    return () => sub.remove();
  });
  return (
    <View
      onLayout={tall ? undefined : (e) => e.nativeEvent.layout.height > room && setTall(true)}
      style={{
        ...column,
        padding: space.xl,
        // Tall: the scroller's soft top end stands in this room, and its content starts clear of it.
        paddingTop: space.xxl - (tall && os === 'ios' ? FADE : 0),
        // iOS 26 floats the sheet with its own margin over the home indicator: less room under the last line.
        paddingBottom: liquidGlass ? space.lg : space.xl,
        // iOS 26+: the system's glass sheet shows through. Everywhere else the sheet is our surface.
        backgroundColor: liquidGlass ? undefined : colors.background,
        // A set height, not a limit: the scroller inside takes what is left of it and cannot collapse.
        ...(tall && { height: room }),
      }}>
      {/* Nothing of ours behind the content on a glass sheet (owner, 2026-12-09): the system's Liquid Glass is the surface. */}
      {closeButton}
      {backButton}
      {tall ? (
        // The native sheet stretches a scroll view it finds as a first child over the whole sheet, and the list then
        // ran on under the actions (owner, 2026-12-15; RNSScreen.mm `tryFindDescendantScrollView`). It follows first
        // children only: these two views that may not be flattened away keep the scroller out of its sight.
        <View collapsable={false} style={{ flex: 1 }}>
          <View collapsable={false} />
          {os === 'ios' ? (
            <Masked style={{ flex: 1 }} maskElement={softEnds}>
              <ScrollView {...measure} style={{ flex: 1 }} contentContainerStyle={{ gap: space.lg, paddingVertical: FADE }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                {top}
              </ScrollView>
            </Masked>
          ) : (
            <ScrollView {...measure} style={{ flex: 1 }} contentContainerStyle={{ gap: space.lg }} fadingEdgeLength={FADE} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              {top}
            </ScrollView>
          )}
        </View>
      ) : (
        top
      )}
      {bottom}
    </View>
  );
}

/** A sheet route on Android or web: the sheet draws its own frame (M3 handle, system bar insets; web: scrim and card). */
function FramedSheet({ top, bottom, closeButton, backButton, title, close, aside }: SheetParts & { title: string; close: () => void; aside?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const beside = os === 'web' && width >= WideBreakpoint ? aside : null;
  const keyboard = useKeyboardHeight();
  const card = (
      // No background: the sheet's own surface shows (Android: the rounded native sheet; web: the card).
      <View
        style={{
          ...column,
          maxHeight: height - insets.top - sheetFrame.gap - keyboard,
          // Web: the card caps it too (`SheetModal`, 100 %), also on a page loaded at this route, where the server's
          // HTML knew no window height and hydration keeps its style. Shrinking lets the body scroll under pinned actions.
          ...(os === 'web' && { flexShrink: 1 }),
          paddingTop: os === 'android' ? space.lg : space.xxl,
          // Clear of the navigation bar; with the keyboard up the sheet sits on the keyboard instead.
          paddingBottom: space.xl + (keyboard ? 0 : insets.bottom),
        }}>
        {os === 'android' ? <View style={{ alignSelf: 'center', ...sheetFrame.handle, borderRadius: radius.full, backgroundColor: colors.secondaryLabel }} /> : null}
        {closeButton}
        {/* Web: level with the close button, which sits above the content's top padding. */}
        {backButton ? <View style={{ paddingHorizontal: space.xl, marginTop: os === 'web' ? space.lg - space.xxl : 0 }}>{backButton}</View> : null}
        <ScrollView
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: space.lg, paddingHorizontal: space.xl }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          fadingEdgeLength={FADE}
          // Android: the content scrolls before the sheet starts to follow the finger.
          nestedScrollEnabled>
          {top}
        </ScrollView>
        {bottom ? <View style={{ gap: space.lg, paddingHorizontal: space.xl }}>{bottom}</View> : null}
      </View>
  );
  return (
    <SheetModal label={title} onClose={close} broad={!!beside}>
      {beside ? (
        <View style={{ flexDirection: 'row', flexShrink: 1 }}>
          <View style={{ flex: 1 }}>{card}</View>
          <View style={{ width: sheetFrame.aside, padding: space.xl, backgroundColor: colors.surface }}>{beside}</View>
        </View>
      ) : (
        card
      )}
    </SheetModal>
  );
}

/**
 * A sheet inside a screen (a row's actions, a report): the native `BottomSheet` around a `Sheet` body.
 * No Cancel button: swiping down (web: the backdrop) closes it.
 * @use A short sheet opened from inside a dashboard or admin screen, such as a row's actions: render it while open, with a `Sheet` (given `onClose`) as its child.
 * @not Anything guests see (a sheet route with `sheetScreenOptions`). A sheet with a form: its drag gesture is jumpy with a form inside. A confirm (`confirm()`).
 * @limit Short admin sheets only. Its child is a `Sheet` body.
 */
export function SheetHost({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    // Web: the dialog's own surface is white or black; ours, so no band of another colour shows around the handle.
    <BottomSheet isPresented onDismiss={onClose} contentPadding={0} containerColor={process.env.EXPO_OS === 'web' ? (colors.background as string) : undefined}>
      {/* Native: the sheet sizes to its content, so without a width chips and titles run off the screen instead of wrapping. */}
      <View style={{ width: process.env.EXPO_OS === 'web' ? '100%' : width }}>{children}</View>
    </BottomSheet>
  );
}
