import { Stack, type ErrorBoundaryProps } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps, type StyleProp, type TextStyle } from 'react-native';

import { Swap } from '@/components/motion';
import { ScreenMessage } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space, tabBarInset } from '@/constants/theme';
import { t } from '@/i18n';

/** Room at the end of every page: past the last row, the home indicator, a toast and (web) the tab pill. */
export const pageBottom = space.xxxl + tabBarInset;

/** The content column of every page: same side padding, same gap between sections, same width, same room at the end. */
export const pageContent = { padding: space.lg, paddingBottom: pageBottom, gap: space.xl, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' } as const;

/**
 * A pushed page's title (owner, 2026-11-26): the display font in the content, under a native bar that only carries the
 * back button. `eyebrow` is a short kind label above it, `subtitle` one quiet line below.
 */
export function PageTitle({
  title,
  eyebrow,
  subtitle,
  children,
  titleStyle,
}: {
  title: string;
  eyebrow?: ReactNode;
  subtitle?: string;
  children?: ReactNode;
  /** A state of the thing itself, e.g. struck through when cancelled. Not for restyling. */
  titleStyle?: StyleProp<TextStyle>;
}) {
  return (
    <View style={{ gap: space.sm }}>
      {eyebrow}
      {/* Renamed or re-counted while open: the words cross-fade in place. */}
      <Swap id={title}>
        <ThemedText variant="display" accessibilityRole="header" style={titleStyle}>
          {title}
        </ThemedText>
      </Swap>
      {subtitle ? (
        <Swap id={subtitle}>
          <ThemedText tone="secondaryLabel">{subtitle}</ThemedText>
        </Swap>
      ) : null}
      {children}
    </View>
  );
}

/**
 * The scaffold of a pushed page: scrolls under the native bar (iOS draws its own fading blur there), one content column.
 * `title` renders `PageTitle` and blanks the bar's title, so the title is never shown twice.
 * Tab roots use `TitledScreen` instead; the dashboard wraps this in its own `Page` (native bar title, wide layout).
 */
export function Page({
  title,
  eyebrow,
  subtitle,
  children,
  ...scroll
}: { title?: string; eyebrow?: ReactNode; subtitle?: string; children: ReactNode } & Omit<ScrollViewProps, 'children' | 'contentContainerStyle'>) {
  return (
    <ThemedView style={{ flex: 1 }}>
      {title ? <Stack.Screen options={{ title, headerTitle: '' }} /> : null}
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" {...scroll} contentContainerStyle={pageContent}>
        {title ? <PageTitle title={title} eyebrow={eyebrow} subtitle={subtitle} /> : null}
        {children}
      </ScrollView>
    </ThemedView>
  );
}

/** What a route's `ErrorBoundary` renders when its query throws (offline, bad id): one message, one retry. */
export function RouteError({ retry, body }: Pick<ErrorBoundaryProps, 'retry'> & { body: string }) {
  return (
    <ScreenMessage icon="offline" title={t('feed.errorTitle')} body={body} action={{ label: t('feed.retry'), onPress: retry }} />
  );
}
