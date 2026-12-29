import { Host } from '@expo/ui';
import type { SnackbarHostRef } from '@expo/ui/jetpack-compose';
import { GlassView } from 'expo-glass-effect';
import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { fadeOut, rise } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { WavingHand } from '@/components/waving-hand';
import { colors, duration, iconSize, liquidGlass, manageLayout, MaxContentWidth, radius, shadow, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { TextTheme } from '../../modules/tip-anchor';

type ToastApi = { show(text: string, opts?: { undo?: () => void; /** The brand hand waves in front (friendly moments only, never errors). */ hand?: boolean }): void };
type Shown = { id: number; text: string; undo?: () => void; hand?: boolean };

const ToastContext = createContext<ToastApi>({ show: () => {} });
const ClearanceContext = createContext<(id: string, height: number) => void>(() => {});
const ColumnContext = createContext<(on: boolean) => void>(() => {});
// The mounted provider's `show`, for code outside a component (`addToPlan`, a menu's action).
let mounted: ToastApi['show'] = () => {};
/** `useToast()` without the hook: the same toast, from a plain function. */
export const toast: ToastApi = { show: (text, opts) => mounted(text, opts) };
const android = process.env.EXPO_OS === 'android';
const web = process.env.EXPO_OS === 'web';
// Required only on Android: the Compose entry patches Image.resolveAssetSource on load, which react-native-web lacks,
// so a plain import took down every server-rendered page.
const SnackbarHost =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only on Android
  process.env.EXPO_OS === 'android' ? (require('@expo/ui/jetpack-compose') as typeof import('@expo/ui/jetpack-compose')).SnackbarHost : undefined;

/**
 * Short confirmation at the bottom of the screen (COMPONENTS.md "Feedback"): "Gespeichert.", "Link kopiert.", with an
 * optional undo. Feedback only, never a tip. Errors go in a `StatusLine` above the action; only a row action with no
 * form reports its error here. Always paired with a haptic by the caller.
 */
export const useToast = (): ToastApi => useContext(ToastContext);

/** An action without a form to carry a status line (a card, a row, a pinned bar): its failure, the `error` of `useRun`, shows as a toast. */
export function useErrorToast(error: string | undefined) {
  const toast = useToast();
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);
}

/**
 * A screen with chrome along the bottom (tab bar, action bar) says how tall it is, so a toast sits above it and never
 * on a control. While the screen is focused; 0 again when it leaves.
 */
export function useToastClearance(height: number) {
  const set = useContext(ClearanceContext);
  // Several on one screen (the tab bar, a bar floating above it): the tallest counts.
  const id = useId();
  useFocusEffect(
    useCallback(() => {
      set(id, height);
      return () => set(id, 0);
    }, [id, height, set]),
  );
}

/**
 * The desk's list tab says it is up (`Desk`): the toast then sits in the list's column, where the tap was, and not
 * across the edge between list and pane.
 */
export function useToastColumn(on: boolean) {
  const set = useContext(ColumnContext);
  useFocusEffect(
    useCallback(() => {
      set(on);
      return () => set(false);
    }, [on, set]),
  );
}

/**
 * Mounted once in the root layout. One toast at a time: a new one replaces the old.
 * iOS: a Liquid Glass capsule (iOS 26; a raised surface before), like the system's own floating controls.
 * Android: the Material 3 snackbar itself. Web: the raised capsule.
 * @use Once in the root layout, around the app: it draws the toast that `useToast()` shows and keeps it above the bottom chrome.
 * @not Anywhere but the root layout. To show a toast call `useToast()`; a screen with a bar along the bottom calls `useToastClearance(height)`.
 * @limit One toast at a time: a new one replaces the old.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [clearance, setHeight] = useState(0);
  const heights = useRef(new Map<string, number>());
  const setClearance = useCallback((id: string, height: number) => {
    if (height) heights.current.set(id, height);
    else heights.current.delete(id);
    setHeight(Math.max(0, ...heights.current.values()));
  }, []);
  const [column, setColumn] = useState(false);
  const { width } = useWindowDimensions();
  const [toast, setToast] = useState<Shown>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const snackbar = useRef<SnackbarHostRef>(null);
  const api = useMemo<ToastApi>(
    () => ({
      show(text, opts) {
        if (android) {
          // The snackbar announces itself and queues; its action is the undo.
          snackbar.current
            ?.showSnackbar({ message: text, actionLabel: opts?.undo ? t('common.undo') : undefined, duration: opts?.undo ? 'long' : 'short' })
            .then((r) => r === 'actionPerformed' && opts?.undo?.());
          return;
        }
        clearTimeout(timer.current);
        setToast({ id: Date.now(), text, undo: opts?.undo, hand: opts?.hand });
        // Web reads its live region below; iOS has none.
        if (process.env.EXPO_OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
        timer.current = setTimeout(() => setToast(undefined), opts?.undo ? duration.toastUndo : duration.toast);
      },
    }),
    [],
  );
  useEffect(() => {
    mounted = api.show;
    return () => clearTimeout(timer.current);
  }, [api]);

  const bottom = insets.bottom + clearance + space.sm;
  const capsule = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touchTarget,
    paddingLeft: space.lg,
    paddingRight: toast?.undo ? space.xs : space.lg,
    paddingVertical: space.xs,
    // A capsule on one line, a rounded box once a long text wraps.
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
  } as const;
  // Said as a number: a width that only its content sets ran past the screen's edges with a long text.
  const room = (column ? manageLayout.list : width) - 2 * space.lg;
  const body = toast ? (
    <>
      {toast.hand ? <WavingHand size={iconSize.body} wave={toast.id} /> : null}
      <ThemedText variant="subhead" style={{ flexShrink: 1 }}>
        {toast.text}
      </ThemedText>
      {toast.undo ? (
        <Button
          variant="plain"
          label={t('common.undo')}
          style={{ paddingHorizontal: space.md }}
          onPress={() => {
            clearTimeout(timer.current);
            setToast(undefined);
            toast.undo?.();
          }}
        />
      ) : null}
    </>
  ) : null;

  return (
    <ClearanceContext.Provider value={setClearance}>
      <ColumnContext.Provider value={setColumn}>
      <ToastContext.Provider value={api}>
        {children}
        <View pointerEvents="box-none" style={[{ position: 'absolute', bottom, paddingHorizontal: space.lg, alignItems: 'center' }, column ? { left: manageLayout.nav, width: manageLayout.list } : { left: 0, right: 0 }]}>
          {/* Web: the live region is there before its text, so screen readers hear the change (one mounted with its text
              is often skipped). Off screen; the capsule below is only what is seen. */}
          {web ? (
            <View role="status" aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 }}>
              {/* design-ok: an unseen live region for screen readers */}
              <Text>{toast?.text}</Text>
            </View>
          ) : null}
          {SnackbarHost ? (
            <Host matchContents={{ vertical: true }} style={{ width: '100%', maxWidth: MaxContentWidth }}>
              <TextTheme>
                <SnackbarHost ref={snackbar} />
              </TextTheme>
            </Host>
          ) : toast ? (
            <Animated.View key={toast.id} entering={rise} exiting={fadeOut} role={web ? undefined : 'status'} accessibilityLiveRegion={web ? undefined : 'polite'} style={{ maxWidth: Math.min(MaxContentWidth, room) }}>
              {/* No opacity or overflow on the glass itself (PLATFORMS.md "Liquid Glass rules"). */}
              {liquidGlass ? (
                <GlassView isInteractive style={capsule}>
                  {body}
                </GlassView>
              ) : (
                <View style={[capsule, { backgroundColor: colors.surfaceRaised, boxShadow: shadow.floating }]}>{body}</View>
              )}
            </Animated.View>
          ) : null}
        </View>
      </ToastContext.Provider>
      </ColumnContext.Provider>
    </ClearanceContext.Provider>
  );
}
