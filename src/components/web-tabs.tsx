import type { Href } from 'expo-router';
import { TabSlot, TabTrigger, useTabsWithTriggers, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Icon } from '@/components/icon';
import { useHydrated } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, MaxContentWidth, radius, space, tabBarInset, touchTarget, useBrand, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

/** `badge`: a count on the icon (Pläne: what is in the plan), shown when above 0. `badgeLabel`: what a screen reader hears for it (default: the plan's wording). */
export type WebTab = { name: string; href: Href; icon: keyof typeof icons; label: string; badge?: number; badgeLabel?: string };

/**
 * The web's tab bar (Expo Router's own web fallback is an unstyled pill of buttons): a bar docked at the bottom like
 * the native ones, five equal items with icon and label, real links (a middle click opens a new tab), the selected one
 * in the selected colour on a pill. It stays `tabBarInset` high over the home indicator, the room every tab root
 * leaves for it; on a wide window its items sit in the 720 px column. Tabs never animate (PLATFORMS.md).
 * @use Once, in the tab layout on web (`app/(tabs)/_layout.tsx`): the bottom tab bar there.
 * @not On iOS or Android (`NativeTabs`). A choice inside a screen (`Segmented`, `DayStrip`).
 * @limit Tabs never animate. Every tab root leaves `tabBarInset` of room for it.
 * `side` (the desk, admin and guest): a column beside the screens that takes the bar's place, with `TabTrigger`s of its own;
 * null keeps the bar, in the same tree, so crossing the breakpoint remounts no screen.
 */
export function WebTabs({ tabs, side }: { tabs: readonly WebTab[]; side?: ReactNode }) {
  // React Compiler would hand back the cached <NavigationContent> element when only the navigator's state changes, and
  // React Navigation's `NavigationContent` must re-render with its hook in the same pass: the tab never switched.
  'use no memo';
  const { NavigationContent } = useTabsWithTriggers({ triggers: tabs.map(({ name, href }) => ({ type: 'internal', name, href })) });
  return (
    <NavigationContent>
      {side === undefined ? (
        <TabSlot style={{ flex: 1 }} />
      ) : (
        <View style={styles.framed}>
          {side}
          <TabSlot style={{ flex: 1 }} />
        </View>
      )}
      {side ? null : (
        <View role="navigation" aria-label={t('common.mainNav')} style={styles.bar}>
          <View style={styles.row}>
            {tabs.map((tab) => (
              <TabTrigger key={tab.name} name={tab.name} asChild>
                <Item icon={tab.icon} label={tab.label} badge={tab.badge} badgeLabel={tab.badgeLabel} />
              </TabTrigger>
            ))}
          </View>
        </View>
      )}
    </NavigationContent>
  );
}

function Item({ icon, label, badge, badgeLabel, isFocused, ...props }: Omit<TabTriggerSlotProps, 'ref'> & { icon: WebTab['icon']; label: string; badge?: number; badgeLabel?: string }) {
  const brand = useBrand();
  // After hydration: the server knows no plan, and the first client render must match its HTML.
  const count = useHydrated() && badge ? badge : 0;
  const tint = isFocused ? brand.selected : colors.secondaryLabel;
  return (
    <Pressable
      {...props}
      aria-current={isFocused ? 'page' : undefined}
      aria-label={count ? `${label}, ${badgeLabel ?? t('plans.badge', { count })}` : undefined}
      style={styles.item}>
      <View style={[styles.pill, isFocused && { backgroundColor: colors.fill }]}>
        <Icon name={icon} size="button" color={tint} />
        {count ? (
          <View style={[styles.badge, { backgroundColor: brand.accent }]}>
            <ThemedText variant="captionStrong" tone="onAccent" style={{ fontVariant: ['tabular-nums'] }}>
              {countText(count)}
            </ThemedText>
          </View>
        ) : null}
      </View>
      <ThemedText variant={isFocused ? 'captionStrong' : 'caption'} numberOfLines={1} style={{ color: tint }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/**
 * One destination in a desk's side column: icon, name and what waits there, the picked one on a fill.
 * @use As the child of a `TabTrigger asChild` in the column passed to `WebTabs` as `side` (the guest rail, `AdminSide`).
 * @not The bottom bar's items (`WebTabs` draws them). A row in a page (`ListRow`). A link that is no tab (`Button`, `Touchable` with `href`).
 * @limit Web, wide windows only. The trigger's press switches the tab; its `href` stays out: `Touchable` would turn it into a link that pushes.
 * `strong` (the guest rail, as drawn 2026-12-17): the picked one in the selected colour (ink) instead of the quiet fill.
 */
export function SideTab({ icon, label, count = 0, countLabel, strong, isFocused, onPress, onLongPress }: Pick<TabTriggerSlotProps, 'isFocused' | 'onPress' | 'onLongPress'> & { icon: keyof typeof icons; label: string; count?: number; /** What a screen reader hears for the count. */ countLabel?: string; strong?: boolean }) {
  const brand = useBrand();
  const inked = strong && isFocused;
  return (
    <Touchable
      row
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="link"
      aria-current={isFocused ? 'page' : undefined}
      aria-label={count && countLabel ? `${label}, ${countLabel}` : undefined}
      style={{
        minHeight: control.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.md,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: inked ? brand.selected : isFocused ? colors.fill : 'transparent',
      }}>
      <Icon name={icon} color={inked ? brand.onSelected : isFocused ? colors.label : colors.secondaryLabel} />
      <ThemedText variant={isFocused ? 'label' : 'subhead'} tone={isFocused ? 'label' : 'secondaryLabel'} numberOfLines={1} style={[{ flex: 1 }, inked ? { color: brand.onSelected } : null]}>
        {label}
      </ThemedText>
      {count > 0 ? <Badge label={countText(count)} /> : null}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  framed: { flex: 1, flexDirection: 'row' },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
    // A CSS value (like the theme's `fluid`), so the server's HTML already clears the home indicator (+html: viewport-fit=cover).
    paddingBottom: 'env(safe-area-inset-bottom)' as unknown as number,
  },
  row: { flexDirection: 'row', width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', minHeight: tabBarInset, paddingHorizontal: space.xs },
  // flexDirection: the trigger slot brings a row of its own.
  item: { flex: 1, flexDirection: 'column', minWidth: 0, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingVertical: space.sm },
  pill: { paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.full },
  // M3's large badge: on the icon's top end corner, grows with its number and the text size.
  badge: { position: 'absolute', top: 0, left: '50%', marginLeft: space.xs, minWidth: space.lg, paddingHorizontal: space.xs, borderRadius: radius.full, alignItems: 'center' },
});
