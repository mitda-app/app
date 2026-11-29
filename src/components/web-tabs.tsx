import type { Href } from 'expo-router';
import { TabSlot, TabTrigger, useTabsWithTriggers, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { useHydrated } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, MaxContentWidth, radius, space, tabBarInset, touchTarget, useBrand, type icons } from '@/constants/theme';
import { t } from '@/i18n';

/** `badge`: a count on the icon (Pläne: what is in the plan), shown when above 0. */
export type WebTab = { name: string; href: Href; icon: keyof typeof icons; label: string; badge?: number };

/**
 * The web's tab bar (Expo Router's own web fallback is an unstyled pill of buttons): a bar docked at the bottom like
 * the native ones, five equal items with icon and label, real links (a middle click opens a new tab), the selected one
 * in the selected colour on a pill. It stays `tabBarInset` high over the home indicator, the room every tab root
 * leaves for it; on a wide window its items sit in the 720 px column. Tabs never animate (PLATFORMS.md).
 */
export function WebTabs({ tabs }: { tabs: readonly WebTab[] }) {
  // React Compiler would hand back the cached <NavigationContent> element when only the navigator's state changes, and
  // React Navigation's `NavigationContent` must re-render with its hook in the same pass: the tab never switched.
  'use no memo';
  const { NavigationContent } = useTabsWithTriggers({ triggers: tabs.map(({ name, href }) => ({ type: 'internal', name, href })) });
  return (
    <NavigationContent>
      <TabSlot style={{ flex: 1 }} />
      <View role="navigation" aria-label={t('common.mainNav')} style={styles.bar}>
        <View style={styles.row}>
          {tabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} asChild>
              <Item icon={tab.icon} label={tab.label} badge={tab.badge} />
            </TabTrigger>
          ))}
        </View>
      </View>
    </NavigationContent>
  );
}

function Item({ icon, label, badge, isFocused, ...props }: Omit<TabTriggerSlotProps, 'ref'> & { icon: WebTab['icon']; label: string; badge?: number }) {
  const brand = useBrand();
  // After hydration: the server knows no plan, and the first client render must match its HTML.
  const count = useHydrated() && badge ? badge : 0;
  const tint = isFocused ? brand.selected : colors.secondaryLabel;
  return (
    <Pressable
      {...props}
      aria-current={isFocused ? 'page' : undefined}
      aria-label={count ? `${label}, ${t('plans.badge', { count })}` : undefined}
      style={styles.item}>
      <View style={[styles.pill, isFocused && { backgroundColor: colors.fill }]}>
        <Icon name={icon} size="button" color={tint} />
        {count ? (
          <View style={[styles.badge, { backgroundColor: brand.accent }]}>
            <ThemedText variant="captionStrong" style={{ color: brand.onAccent, fontVariant: ['tabular-nums'] }}>
              {count}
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

const styles = StyleSheet.create({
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
