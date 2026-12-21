import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { focusRestored } from '@/components/document-title';
import { colors, MaxContentWidth, radius, sheetFrame, spring, stagger } from '@/constants/theme';

// What last had focus: by the time a sheet route mounts, the control that opened it has lost focus to the body.
let lastFocused: EventTarget | null = null;
if (typeof document !== 'undefined') document.addEventListener('focusout', (e) => void (lastFocused = e.target), true);

/**
 * Web: a sheet route is a modal <dialog> over the page the stack keeps below it (`transparentModal`). The browser makes
 * the page inert, moves focus in and back out, and turns Escape into `cancel`; a click on the scrim closes too.
 * Phone widths: docked to the bottom. Wider: a centred card. It springs in; under Reduce Motion it only fades.
 */
export function SheetModal({ label, onClose, broad, children }: { label: string; onClose: () => void; /** Room for a second column beside the sheet (`Sheet` `aside`). */ broad?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const wide = useWindowDimensions().width > MaxContentWidth;
  const reduce = useReducedMotion();
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withSpring(1, spring.default);
  }, [shown]);
  // Open only while the route is on top: an open modal dialog would leave a page pushed over it inert.
  useFocusEffect(
    useCallback(() => {
      const dialog = ref.current;
      const active = document.activeElement;
      const before = active && active !== document.body ? active : lastFocused;
      dialog?.showModal();
      return () => {
        dialog?.close();
        if (!(before instanceof HTMLElement) || !before.isConnected) return;
        focusRestored();
        // Once the page under it is back in front: while the route closes it cannot take focus yet.
        setTimeout(() => before.focus({ preventScroll: true }), 0);
      };
    }, []),
  );
  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(shown.value, 1) }));
  const card = useAnimatedStyle(() =>
    reduce || wide
      ? { opacity: Math.min(shown.value, 1), transform: [{ translateY: reduce ? 0 : (1 - shown.value) * stagger.rise }] }
      : { transform: [{ translateY: `${(1 - shown.value) * 100}%` }] },
  );
  const corners = wide ? { borderRadius: radius.xxl } : { borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl };

  return (
    <dialog
      ref={ref}
      data-sheet=""
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      style={{ inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', margin: 0, padding: 0, border: 'none', background: 'transparent', overflow: 'hidden' }}>
      {/* The system's own backdrop would sit under ours without fading. */}
      <style>{'[data-sheet]::backdrop { background: transparent; }'}</style>
      <div
        onClick={(e) => e.target === e.currentTarget && onClose()}
        style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: wide ? 'center' : 'flex-end', padding: wide ? sheetFrame.gap / 2 : 0, boxSizing: 'border-box' }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: sheetFrame.scrim }, scrim]} />
        {/* @ts-expect-error dataSet is react-native-web's (global.css lifts the card in dark mode, like the native sheets). */}
        <Animated.View dataSet={{ sheet: 'card' }} style={[{ width: '100%', maxWidth: broad ? sheetFrame.broad : MaxContentWidth, maxHeight: '100%', overflow: 'hidden', backgroundColor: colors.background }, corners, card]}>
          {children}
        </Animated.View>
      </div>
    </dialog>
  );
}
