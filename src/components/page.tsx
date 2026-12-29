import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { HeaderBackButton, type HeaderBackButtonProps } from 'expo-router/react-navigation';
import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View, type ScrollViewProps, type StyleProp, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WithAppBanner } from '@/components/app-banner';
import { LinkFoot, useLinkFrame } from '@/components/link-frame';
import { Swap } from '@/components/motion';
import { ScreenMessage } from '@/components/screen-state';
import { titleBreak } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space, tabBarInset } from '@/constants/theme';
import { titleVariant } from '@/utils/title-fit';
import { t } from '@/i18n';
import { adminError } from '@/utils/manage-error';

const os = process.env.EXPO_OS;

/** Room at the end of every page: past the last row, the home indicator, a toast and (web) the tab pill. */
export const pageBottom = space.xxxl + tabBarInset;

/** The content column of every page: same side padding, same gap between sections, same width, same room at the end. */
export const pageContent = {
  padding: space.lg,
  paddingBottom: pageBottom,
  gap: space.xl,
  width: '100%',
  maxWidth: MaxContentWidth,
  alignSelf: 'center',
} as const;

/**
 * Web: a pushed page's header keeps to the content column (wide windows centre the page, so the arrow does too), and
 * its back button says "Zurück" instead of the previous route's name ("(tabs), back"). Native bars are the system's.
 */
export function useColumnHeader(): object {
  const { width } = useWindowDimensions();
  if (os !== 'web') return {};
  const side = { paddingHorizontal: Math.max(0, (width - MaxContentWidth) / 2) };
  // Options of the web stack's JS header, which the native stack's types leave out.
  return {
    headerLeftContainerStyle: side,
    headerRightContainerStyle: side,
    headerLeft: ({ canGoBack, ...props }: HeaderBackButtonProps & { canGoBack?: boolean }) =>
      canGoBack ? <HeaderBackButton {...props} accessibilityLabel={t('common.goBack')} /> : null,
  };
}

/**
 * The display title of a page that is a moment of its own, in the content under a native bar that only carries the
 * back button: a page opened from a shared link (an invite, a list, an evening, a vote), the Drop, the filter.
 * `eyebrow` is a short kind label above it, `subtitle` one quiet line below. It is the page's h1.
 * `fit`: a title somebody else wrote (an event, a place) steps down a display size when it would not fit in two
 * lines (`titleVariant`); our own titles are written to fit and stay at the one size.
 * @use The display title of a shared-link page or a brand moment, in the content under a native bar that only carries the back button.
 * @not An ordinary pushed page: its title is the native bar's (`Page` with `title`; owner, 2026-12-08). Tab roots (`TitledScreen`). Dashboard pages: the native bar title. A heading inside the page (`SectionHeader`).
 * @limit One per page: it is the h1. Never next to a bar title.
 */
export function PageTitle({
  title,
  eyebrow,
  subtitle,
  children,
  titleStyle,
  fit,
}: {
  title: string;
  eyebrow?: ReactNode;
  subtitle?: string;
  children?: ReactNode;
  /** A state of the thing itself, e.g. struck through when cancelled. Not for restyling. */
  titleStyle?: StyleProp<TextStyle>;
  /** For a title we did not write: the display size steps down until it fits in two lines. */
  fit?: boolean;
}) {
  const breaks = titleBreak();
  return (
    <View style={{ gap: space.sm }}>
      {eyebrow}
      {/* Renamed or re-counted while open: the words cross-fade in place. */}
      <Swap id={title}>
        <ThemedText variant={fit ? titleVariant(title) : 'display'} accessibilityRole="header" aria-level={1} {...breaks} style={[breaks.style, titleStyle]}>
          {title}
        </ThemedText>
      </Swap>
      {subtitle ? (
        <Swap id={subtitle}>
          {/* Under a title somebody else wrote it is the title's second half (an event's subtitle): as strong as a row title. */}
          {fit ? <ThemedText variant="headline">{subtitle}</ThemedText> : <ThemedText tone="secondaryLabel">{subtitle}</ThemedText>}
        </Swap>
      ) : null}
      {children}
    </View>
  );
}

/**
 * The scaffold of a pushed page: scrolls under the native bar (iOS draws its own fading blur there), one content column.
 * `title` is the native bar's title, next to its back button (owner, 2026-12-08: display titles are for tab roots; a
 * subpage wears the system's bar). `subtitle` is one quiet line that opens the content.
 * Tab roots use `TitledScreen` instead; the dashboard has its own `Page` (wide layout).
 * @use The scaffold of a pushed consumer page: one content column that scrolls under the native bar; `title` is the bar's title.
 * @not Tab roots (`TitledScreen`). Event and place pages (`DetailPage`). Sheets (`Sheet`). Dashboard pages (`Page` in `screens/manage/page.tsx`) and forms (`FormScreen`). Brand moments (`Poster`). Public site pages (`SitePage`).
 */
export function Page({
  title,
  subtitle,
  children,
  ...scroll
}: { title?: string; subtitle?: string; children: ReactNode } & Omit<ScrollViewProps, 'children' | 'contentContainerStyle'>) {
  const header = useColumnHeader();
  // iOS adds the home indicator itself (`automatic`); Android draws edge to edge, so the end clears the navigation bar here.
  const insets = useSafeAreaInsets();
  const bottom = os === 'ios' ? 0 : insets.bottom;
  // Opened cold from a link (web): the page's top is `LinkTop`, so the empty bar goes.
  const framed = useLinkFrame();
  return (
    <ThemedView style={{ flex: 1 }}>
      {title || os === 'web' ? <Stack.Screen options={{ ...(title && { title }), ...header, ...(os === 'web' && { headerShown: !framed }) }} /> : null}
      <WithAppBanner>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          {...scroll}
          contentContainerStyle={[pageContent, { paddingBottom: pageBottom + bottom }]}>
          {subtitle ? <ThemedText tone="secondaryLabel">{subtitle}</ThemedText> : null}
          {children}
          <LinkFoot next />
        </ScrollView>
      </WithAppBanner>
    </ThemedView>
  );
}

/**
 * What a route's `ErrorBoundary` renders when its query throws (the backend failed, a bad id): one message, one retry.
 * Never "no connection": a query without one waits (`useOffline`), it only throws once the server has answered.
 * @use What a route file's `ErrorBoundary` renders when its query throws (the backend failed, a bad id): one message and a retry, for admins the error in full.
 * @not An error of an action on a loaded screen (`StatusLine` above the action). Offline while loading (`OfflineMessage`). Empty or not found (`ScreenMessage`).
 */
export function RouteError({ error, retry, body }: ErrorBoundaryProps & { body: string }) {
  return <ScreenMessage icon="warning" title={t('common.serverTitle')} body={body} detail={adminError(error)} action={{ label: t('common.retry'), onPress: retry, variant: 'tonal' }} />;
}
