import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { Badge } from '@/components/badge';
import type { BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { ScreenTitle } from '@/components/screen-title';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, MaxContentWidth, MaxWideWidth, space, touchTarget, WideBreakpoint } from '@/constants/theme';
import { formatDay, formatTime } from '@/utils/format';

/** Wide web: room for two columns (docs/tech/MANAGE.md "Rework v2"). Always false on a phone. */
export function useWide() {
  return useWindowDimensions().width >= WideBreakpoint;
}

/**
 * Non-form dashboard page: Stack title + scrolling column at the content width. Forms use `FormScreen`.
 * `wide`: the column may grow to `MaxWideWidth` on wide web; lay the children out with `Columns`.
 */
export function Page({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  const isWide = useWide();
  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          padding: space.lg,
          // Room for a toast above the last row.
          paddingBottom: space.xxxl + space.xl,
          gap: space.xl,
          maxWidth: wide && isWide ? MaxWideWidth : MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}>
        {children}
      </ScrollView>
    </ThemedView>
  );
}

/** Loading state shaped like a titled section of rows. */
export function PageSkeleton() {
  return (
    <View style={{ gap: space.md }}>
      <Skeleton width="40%" height={20} />
      <Skeleton height={touchTarget * 3} />
      <Skeleton height={touchTarget * 2} />
    </View>
  );
}

/** The page's display title (same font and place as the app's tab titles), one status line, then controls. Use with `<Page title="">`. */
export function Hero({ title, line, children }: { title: string; line?: string; children?: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <ScreenTitle>{title}</ScreenTitle>
      {line ? <ThemedText tone="secondaryLabel">{line}</ThemedText> : null}
      {children ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, paddingTop: space.xs }}>{children}</View> : null}
    </View>
  );
}

/** A titled part of a page. The heading wears the display font, like the feed's section titles. */
export function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <ThemedText variant="displaySmall" accessibilityRole="header">
          {title}
        </ThemedText>
        {hint ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {hint}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </View>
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
      <View style={{ flex: 3, gap: space.xl }}>{left}</View>
      <View style={{ flex: 2, gap: space.xl }}>{right}</View>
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
}: {
  time: number;
  day?: boolean;
  title: string;
  subtitle?: string;
  badge?: BadgeSpec;
  marked?: boolean;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View style={{ alignItems: 'center', minWidth: space.xxxl + space.sm }}>
        <ThemedText variant="displayStub" tone={marked ? 'dealText' : 'label'} style={{ fontVariant: ['tabular-nums'] }}>
          {formatTime(time)}
        </ThemedText>
        {day ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {formatDay(time)}
          </ThemedText>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="headline">{title}</ThemedText>
        {subtitle ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {subtitle}
          </ThemedText>
        ) : null}
        {badge ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Badge label={badge.label} muted={badge.tone === 'muted'} />
          </View>
        ) : null}
      </View>
      {onPress ? <Icon name="chevron" size="inline" color={colors.tertiaryLabel} /> : null}
    </>
  );
  const style = { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md } as const;
  return onPress ? (
    <Touchable row accessibilityRole="button" onPress={onPress} style={style}>
      {content}
    </Touchable>
  ) : (
    <View style={style}>{content}</View>
  );
}
