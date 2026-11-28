import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { BottomSheet } from '@expo/ui';
import { useWindowDimensions, View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { colors, glassSheet, MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';

/** Closes a sheet route. Opened directly on web there is nothing to go back to. */
export function useCloseSheet() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

/**
 * The body of every sheet (COMPONENTS.md "Sheet"), in a `formSheet` route (`sheetScreenOptions`) or an `@expo/ui` BottomSheet.
 * Slots, always in this order: hero → title + one line → the one main thing (children) → status → actions → fine print.
 * `ask` (default): we need something from you. Left-aligned, no hero.
 * `moment`: something just happened. Centred, hero on top.
 * No Cancel button: swiping down is cancel. Web has no swipe, so it gets the close button.
 * No ScrollView: it would collapse the measured height of a fit-to-content sheet.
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
}: {
  kind?: 'ask' | 'moment';
  /** `moment` only: the hand, the logo, a sticker. */
  hero?: ReactNode;
  title: string;
  body?: string;
  children?: ReactNode;
  /** How the action went. Its line is always reserved, so the sheet never jumps. Omit on sheets with nothing to report. */
  status?: { text?: string; error?: boolean };
  /** One filled primary first, at most one quiet alternative, destructive last as red text. */
  actions?: ReactNode;
  footnote?: string;
  /** Inside a BottomSheet (not a route): what the web close button does. Routes close themselves. */
  onClose?: () => void;
}) {
  const back = useCloseSheet();
  const close = onClose ?? back;
  const centred = kind === 'moment';
  return (
    <View
      style={{
        padding: space.xl,
        paddingTop: space.xxl,
        gap: space.lg,
        width: '100%',
        maxWidth: MaxContentWidth,
        alignSelf: 'center',
        // iOS 26+: the system's glass sheet shows through. Everywhere else the sheet is our surface.
        backgroundColor: glassSheet ? undefined : colors.background,
      }}>
      {process.env.EXPO_OS === 'web' ? (
        <IconButton icon="close" label={t('sheet.close')} onPress={close} style={{ position: 'absolute', top: space.lg, right: space.lg, zIndex: 1 }} />
      ) : null}
      {centred && hero ? <View style={{ alignItems: 'center' }}>{hero}</View> : null}
      <View style={{ gap: space.sm, alignItems: centred ? 'center' : undefined, paddingRight: !centred && process.env.EXPO_OS === 'web' ? space.xxxl : 0 }}>
        {/* A sheet that moves on a step (asked → done) cross-fades its words in place. */}
        <Swap id={title}>
          <ThemedText variant={centred ? 'displaySmall' : 'display'} accessibilityRole="header" style={{ textAlign: centred ? 'center' : 'left' }}>
            {title}
          </ThemedText>
        </Swap>
        {body ? (
          <Swap id={body}>
            <ThemedText tone="secondaryLabel" style={{ textAlign: centred ? 'center' : 'left' }}>
              {body}
            </ThemedText>
          </Swap>
        ) : null}
      </View>
      {children}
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
    </View>
  );
}

/**
 * A sheet inside a screen (a row's actions, a report): the native `BottomSheet` around a `Sheet` body.
 * No Cancel button: swiping down (web: the backdrop) closes it.
 */
export function SheetHost({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <BottomSheet isPresented onDismiss={onClose} contentPadding={0}>
      {/* Native: the sheet sizes to its content, so without a width chips and titles run off the screen instead of wrapping. */}
      <View style={{ width: process.env.EXPO_OS === 'web' ? '100%' : width }}>{children}</View>
    </BottomSheet>
  );
}
