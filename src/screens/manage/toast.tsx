import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { colors, duration, ease, MaxContentWidth, radius, shadow, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';

type ToastApi = { show(text: string, opts?: { undo?: () => void }): void };
type Shown = { id: number; text: string; undo?: () => void };

// Long enough to read one line; with an undo the user also has to decide and reach for it.
const SHOW_MS = 4000;
const UNDO_MS = 8000;

const ToastContext = createContext<ToastApi>({ show: () => {} });

/** Short confirmation at the bottom of the dashboard, for actions that can be taken back. Outside the provider `show` does nothing. */
export const useToast = (): ToastApi => useContext(ToastContext);

/** Mounted once in ManageLayout, around the dashboard's stack. One toast at a time: a new one replaces the old. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Shown>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const api = useMemo<ToastApi>(
    () => ({
      show(text, opts) {
        clearTimeout(timer.current);
        setToast({ id: Date.now(), text, undo: opts?.undo });
        // Android and web read the live region below; iOS has none.
        if (process.env.EXPO_OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
        timer.current = setTimeout(() => setToast(undefined), opts?.undo ? UNDO_MS : SHOW_MS);
      },
    }),
    [],
  );
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + space.lg, paddingHorizontal: space.lg, alignItems: 'center' }}>
        {toast ? (
          <Animated.View
            key={toast.id}
            // Reanimated skips both while Reduce Motion is on: the toast then just appears and disappears.
            entering={FadeInDown.duration(duration.enter).easing(ease.out)}
            exiting={FadeOut.duration(duration.small)}
            role="status"
            accessibilityLiveRegion="polite"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
              minHeight: touchTarget,
              maxWidth: MaxContentWidth,
              paddingLeft: space.lg,
              paddingRight: toast.undo ? space.xs : space.lg,
              paddingVertical: space.xs,
              borderRadius: radius.lg,
              borderCurve: 'continuous',
              backgroundColor: colors.surfaceRaised,
              boxShadow: shadow.floating,
            }}>
            <ThemedText variant="subhead" style={{ flexShrink: 1 }}>
              {toast.text}
            </ThemedText>
            {toast.undo ? (
              <Button
                variant="plain"
                label={t('manage.shell.undo')}
                style={{ paddingHorizontal: space.md }}
                onPress={() => {
                  clearTimeout(timer.current);
                  setToast(undefined);
                  toast.undo?.();
                }}
              />
            ) : null}
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}
