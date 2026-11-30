import { Stack } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Card, SectionHeader } from '@/components/card';
import { ListRow, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Media, type Kind } from '@/components/media';
import { Appear, Swap, skeletonOut, slide } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { ScreenTitle } from '@/components/screen-title';
import { Segmented } from '@/components/segmented';
import { Skeleton } from '@/components/skeleton';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, control, manageLayout, MaxWideWidth, radius, space, touchTarget, WideBreakpoint, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDay, formatTime } from '@/utils/format';

/** Wide web: room for two columns (docs/tech/MANAGE.md "Rework v2"). Always false on a phone. */
export function useWide() {
  return useWindowDimensions().width >= WideBreakpoint;
}

/**
 * Non-form dashboard page: Stack title + scrolling column with the app's `pageContent`. Forms use `FormScreen`.
 * `wide`: the column may grow to `MaxWideWidth` on wide web; lay the children out with `Columns`.
 */
export function Page({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  const isWide = useWide();
  // Android draws edge to edge, so the window no longer shrinks for the keyboard: the column does (like `FormScreen`),
  // which keeps the focused field in view. iOS insets the scroll view itself.
  const keyboard = useAnimatedKeyboard();
  const lift = useAnimatedStyle(() => (process.env.EXPO_OS === 'android' ? { paddingBottom: keyboard.height.value } : {}));
  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title }} />
      <Animated.View style={[{ flex: 1 }, lift]}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[pageContent, wide && isWide ? { maxWidth: MaxWideWidth } : null]}>
          {children}
        </ScrollView>
      </Animated.View>
    </ThemedView>
  );
}

/** The dashboard's one page skeleton: a heading over a block of rows. */
export function PageSkeleton() {
  return (
    <Animated.View exiting={skeletonOut} style={{ gap: space.md }}>
      <Skeleton width="40%" height={manageLayout.skeleton.heading} />
      <Skeleton height={touchTarget * 3} />
      <Skeleton height={touchTarget * 2} />
    </Animated.View>
  );
}

/** The dashboard's one thumbnail size (rows, their skeleton). */
const THUMB = control.lg;

/** The dashboard's one list skeleton: rows of two lines, with a picture and a search field where the list has them. */
export function ListSkeleton({ rows = 6, search, thumb = true }: { rows?: number; search?: boolean; thumb?: boolean }) {
  return (
    <Animated.View exiting={skeletonOut} style={{ gap: space.lg }}>
      {search ? <Skeleton height={touchTarget} /> : null}
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {thumb ? <Skeleton width={THUMB} height={THUMB} /> : null}
          <View style={{ flex: 1, gap: space.sm }}>
            <Skeleton width="60%" height={manageLayout.skeleton.title} />
            <Skeleton width="40%" height={manageLayout.skeleton.line} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

/** Not found (deleted, bad id): the same message everywhere, with the way back. */
export function NotFound({ back, onBack }: { back: string; onBack: () => void }) {
  return <Message icon="empty" title={t('common.notFound')} action={{ label: back, onPress: onBack }} />;
}

/** A detail screen before its form can mount: the page skeleton while loading, `NotFound` otherwise. */
export function PageState({ title, loading, back, onBack }: { title: string; loading: boolean; back: string; onBack: () => void }) {
  return <Page title={title}>{loading ? <PageSkeleton /> : <NotFound back={back} onBack={onBack} />}</Page>;
}

/** The display title of the dashboard's overview pages (home, /manage, admin overview), one status line, then controls. Use with `<Page title="">`. */
export function Hero({ title, line, children }: { title: string; line?: string; children?: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <ScreenTitle>{title}</ScreenTitle>
      {/* The status line follows live data (a deal switched off, a rejection in): it crossfades. */}
      {line ? (
        <Swap id={line}>
          <ThemedText tone="secondaryLabel">{line}</ThemedText>
        </Swap>
      ) : null}
      {children ? <Actions style={{ paddingTop: space.xs }}>{children}</Actions> : null}
    </View>
  );
}

/** A titled part of an overview page (`SectionHeader` editorial). Rows, settings and forms use `Section` instead. */
export function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    // A block above that comes, goes or grows (a late query, a live list): this one glides to its new place.
    <Animated.View layout={slide} style={{ gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <SectionHeader title={title} level="editorial" />
        {hint ? (
          <Swap id={hint}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {hint}
            </ThemedText>
          </Swap>
        ) : null}
      </View>
      {children}
    </Animated.View>
  );
}

/** Two columns on wide web, one after the other on a phone (left first). */
export function Columns({ left, right }: { left: ReactNode; right: ReactNode }) {
  const wide = useWide();
  if (!wide) {
    return (
      <>
        {left}
        {right}
      </>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.xxl }}>
      <View style={{ flex: 3, gap: pageContent.gap }}>{left}</View>
      <View style={{ flex: 2, gap: pageContent.gap }}>{right}</View>
    </View>
  );
}

/**
 * Error line + the one submit button of a form without `FormScreen` (a pane, a section's own action). `children` go under
 * the button (a hint, the legal note). `busyLabel`: what the button says while it runs.
 */
export function Submit({ error, busyLabel, children, ...button }: ComponentProps<typeof Button> & { error?: string; busyLabel?: string; children?: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <StatusLine text={error} error />
      {/* An error line makes room above: the button glides down instead of jumping. */}
      <Animated.View layout={slide} style={{ gap: space.sm }}>
        <Button {...button} label={button.busy ? (busyLabel ?? t('manage.shell.saving')) : button.label} />
        {children}
      </Animated.View>
    </View>
  );
}

/** A destructive action of a form (remove, leave), set apart at the start of its row. */
export function DangerButton({ icon = 'trash', label, onPress }: { icon?: keyof typeof icons; label: string; onPress: () => void }) {
  return (
    <View style={{ padding: space.sm, alignItems: 'flex-start' }}>
      <Button variant="plain" tone="destructive" icon={icon} label={label} onPress={onPress} />
    </View>
  );
}

/** An unread count on a button or badge: "99+" past 99, so the label keeps its width. */
export const countText = (n: number) => (n > 99 ? '99+' : n);

/** `Segmented` as a row of a `Section`, with the row's padding. */
export function SegmentedRow<T extends string>(props: ComponentProps<typeof Segmented<T>>) {
  return (
    <View style={{ padding: space.lg }}>
      <Segmented {...props} />
    </View>
  );
}

/** A row of buttons that wraps: page controls, the actions of a card. */
export function Actions({ children, style }: { children: ReactNode; style?: ComponentProps<typeof View>['style'] }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

/** The feed card's "ticket stub": the time in the display font, the weekday below it. A row's or a tile's leading. */
export function Stub({ time, day, marked }: { time: number; day?: boolean; marked?: boolean }) {
  return (
    <View style={{ alignItems: 'center', minWidth: THUMB }}>
      <ThemedText variant="displayStub" tone={marked ? 'dealText' : 'label'} style={{ fontVariant: ['tabular-nums'] }}>
        {formatTime(time)}
      </ThemedText>
      {day ? (
        <ThemedText variant="caption" tone="secondaryLabel">
          {formatDay(time)}
        </ThemedText>
      ) : null}
    </View>
  );
}

/**
 * Row with the feed card's "ticket stub" on the left: the time in the display font, the weekday below it.
 * Sits inside a `Section`. `marked`: the stub wears the deal colour (a redemption that is on a guest's screen right now).
 */
export function StubRow({
  time,
  day,
  title,
  subtitle,
  badge,
  marked,
  onPress,
  trailing,
}: {
  time: number;
  day?: boolean;
  title: string;
  subtitle?: string;
  badge?: BadgeSpec;
  marked?: boolean;
  onPress?: () => void;
  trailing?: ReactNode;
}) {
  return (
    <ListRow
      leading={<Stub time={time} day={day} marked={marked} />}
      title={title}
      subtitle={subtitle}
      badge={badge}
      onPress={onPress}
      trailing={trailing}
    />
  );
}

/** Square picture of a list row: the entry's photo or its brand art. */
export function Thumb({ image, kind, seed, categories = [] }: { image: string | null; kind: Kind; seed: string; categories?: readonly string[] }) {
  return (
    <View style={{ width: THUMB, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
      <Media image={image} kind={kind} seed={seed} categories={categories} aspect={1} />
    </View>
  );
}

/** Same footprint as `Thumb` for rows without a picture (deals, series, people). */
export function ThumbIcon({ icon }: { icon: keyof typeof icons }) {
  return (
    <View style={{ width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill }}>
      <Icon name={icon} size="button" color={colors.secondaryLabel} />
    </View>
  );
}

/**
 * A row that opens a tray below it (`Tray`), not a page: `chevronDown` instead of the navigation chevron.
 * Without `onToggle` it is a plain row (a viewer who may not open it).
 */
export function ExpandRow({ open, onToggle, ...row }: Omit<ComponentProps<typeof ListRow>, 'onPress' | 'trailing'> & { open: boolean; onToggle?: () => void }) {
  if (!onToggle) return <ListRow {...row} />;
  return (
    // `ListRow` draws the navigation chevron on every pressable row, so the press sits on a wrapper.
    <Touchable row accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle}>
      <ListRow {...row} trailing={<Icon name="chevronDown" size="inline" color={colors.tertiaryLabel} />} />
    </Touchable>
  );
}

/** The actions an `ExpandRow` reveals. */
export function Tray({ children }: { children: ReactNode }) {
  return (
    <Appear>
      <Actions style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>{children}</Actions>
    </Appear>
  );
}

/**
 * The dashboard's one info card: how something works, what happens next, or (`alert`) what was rejected and why.
 * `body` is the reason in the admin's words, `hint` what to do about it.
 */
export function InfoCard({
  icon,
  title,
  body,
  hint,
  alert,
  action,
}: {
  icon: keyof typeof icons;
  title: string;
  body?: string | null;
  hint?: string;
  alert?: boolean;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <Card accessibilityRole={alert ? 'alert' : undefined} style={[{ flexDirection: 'row' }, alert ? { borderWidth: 1, borderColor: colors.destructive } : null]}>
      <Icon name={icon} color={alert ? colors.destructive : colors.secondaryLabel} />
      <View style={{ flex: 1, gap: space.xs }}>
        <ThemedText variant="headline" accessibilityRole="header" aria-level={2}>
          {title}
        </ThemedText>
        {body ? <ThemedText>{body}</ThemedText> : null}
        {hint ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {hint}
          </ThemedText>
        ) : null}
        {action ? <Button variant="tonal" label={action.label} onPress={action.onPress} style={{ alignSelf: 'flex-start', marginTop: space.xs }} /> : null}
      </View>
    </Card>
  );
}
