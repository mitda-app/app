import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { BottomSheet } from '@expo/ui';
import { Keyboard, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { SheetModal } from '@/components/sheet-modal';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { colors, glassSheet, MaxContentWidth, radius, sheetFrame, space } from '@/constants/theme';
import { t } from '@/i18n';

const os = process.env.EXPO_OS;

/** Back, or home when there is nothing to go back to (a page opened directly on web, a deep link). */
export function useGoBack() {
  const router = useRouter();
  // Stable, so an effect may depend on it (auth/app.tsx steps back once on mount).
  return useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);
}

/** Android: how much of the screen the keyboard takes (0 while it is closed); 0 elsewhere. */
function useKeyboardHeight(on: boolean) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!on) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [on]);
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
 * iOS: no ScrollView while the sheet fits, it would collapse the measured height of a fit-to-content sheet. A sheet
 * that grows past the screen (many options, large text) takes the screen's height instead and scrolls everything above
 * its actions, which stay pinned: nothing is ever cut off out of reach. Android and web routes: the sheet
 * draws its own frame (M3 handle, system bar insets; web: scrim and card), never grows past the screen and the keyboard,
 * and scrolls everything above the actions, so the main button stays in reach at any text size.
 * @use The whole body of a sheet route (its screen uses `sheetScreenOptions`), or of a `SheetHost` in the dashboard. One per sheet.
 * @not A sheet body laid out by hand. A confirm for delete, remove or cancel (`confirm()`). A native alert or a centred custom dialog. A long form with a keyboard (a pushed `Page`). "Saved" feedback (`useToast()`).
 * @limit Actions: one filled primary, at most one quiet alternative, destructive last as red text, never two equal buttons side by side. No Cancel or "Später" button. Errors go in `status`, not in a `StatusLine` of your own. No `ScrollView` inside on iOS.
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
  /** One filled primary first, at most one quiet alternative, destructive last as red text. */
  actions?: ReactNode;
  footnote?: string;
  /** Inside a BottomSheet (not a route): what the web close button does. Routes close themselves. */
  onClose?: () => void;
  /** The close button on iOS and Android as well: only for a sheet that stays open over a live page. */
  closable?: boolean;
}) {
  const back = useGoBack();
  const close = onClose ?? back;
  const centred = kind === 'moment';
  // A route on Android or web (not inside a BottomSheet, which brings its own frame).
  const framed = os !== 'ios' && !onClose;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const keyboard = useKeyboardHeight(framed && os === 'android');
  // Unframed (iOS, a BottomSheet): taller than the screen can show. Stays once true, so the sheet doesn't flip back and
  // forth around the limit; the content mounts again once when it turns (it moves into the scroller).
  const room = height - insets.top - sheetFrame.gap;
  // Its height once it turned: the screen's room, or what the system gave the sheet when that is less.
  const [tall, setTall] = useState<number>();
  const [given, setGiven] = useState(0);
  const padTop = space.xxl;
  // iOS 26 floats the sheet with its own margin over the home indicator: less room under the last line.
  const padBottom = glassSheet ? space.lg : space.xl;

  const closeButton =
    os === 'web' || closable ? <IconButton icon="close" label={t('common.close')} onPress={close} style={{ position: 'absolute', top: space.lg, right: space.lg, zIndex: 1 }} /> : null;
  const top = (
    <>
      {centred && hero ? <View style={{ alignItems: 'center' }}>{hero}</View> : null}
      <View style={{ gap: space.sm, alignItems: centred ? 'center' : undefined, paddingRight: !centred && closeButton ? space.xxxl : 0 }}>
        {/* A sheet that moves on a step (asked → done) cross-fades its words in place. */}
        <Swap id={title}>
          <ThemedText variant={centred ? 'displaySmall' : 'display'} accessibilityRole="header" aria-level={2} style={{ textAlign: centred ? 'center' : 'left' }}>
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
      {children}
    </>
  );
  const bottom = (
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
  );
  const column = { gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' } as const;

  if (!framed) {
    return (
      <View
        onLayout={
          tall
            ? undefined
            : (e) => {
                const h = e.nativeEvent.layout.height;
                if (h > room) setTall(room);
                else setGiven(h);
              }
        }
        style={{
          ...column,
          padding: space.xl,
          paddingTop: padTop,
          paddingBottom: padBottom,
          // iOS 26+: the system's glass sheet shows through. Everywhere else the sheet is our surface.
          backgroundColor: glassSheet ? undefined : colors.background,
          // A set height, not a limit: the scroller inside takes what is left of it and cannot collapse.
          ...(tall && { height: tall }),
        }}>
        {/* Nothing of ours behind the content on a glass sheet (owner, 2026-12-09): the system's Liquid Glass is the surface. */}
        {closeButton}
        {tall ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: space.lg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            {top}
          </ScrollView>
        ) : (
          // The system caps a sheet before `room` on some devices and the content then ran on under the actions
          // (owner, 2026-12-15): this block never shrinks, so its height is what the content needs, and more than the
          // sheet was given turns the sheet tall at that height.
          <View style={{ gap: space.lg, flexShrink: 0 }} onLayout={(e) => given > 0 && e.nativeEvent.layout.height > given - padTop - padBottom + 1 && setTall(given)}>
            {top}
            {bottom}
          </View>
        )}
        {tall ? bottom : null}
      </View>
    );
  }
  return (
    <SheetModal label={title} onClose={close}>
      {/* No background: the sheet's own surface shows (Android: the rounded native sheet; web: the card). */}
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
        <ScrollView
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: space.lg, paddingHorizontal: space.xl }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          // Android: the content scrolls before the sheet starts to follow the finger.
          nestedScrollEnabled>
          {top}
        </ScrollView>
        {actions || status || footnote ? <View style={{ gap: space.lg, paddingHorizontal: space.xl }}>{bottom}</View> : null}
      </View>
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
