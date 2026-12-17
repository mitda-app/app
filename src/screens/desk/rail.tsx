import { useRouter, type Href } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppCard } from '@/components/app-banner';
import { BrandMark } from '@/components/brand-mark';
import { Icon } from '@/components/icon';
import { fadeIn, fadeOut, slide, Swap } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { SideTab, type WebTab } from '@/components/web-tabs';
import { brandSurface, colors, control, duration, manageLayout, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { wantSearchFocus } from '@/screens/search/field';
import { haptic } from '@/utils/haptics';
import { usePlanCount } from '@/utils/plan-tray';
import { learn } from '@/utils/tips';

/** Two picks make a vote: the plan card's track has that many steps. */
const VOTE = 2;

/**
 * The guest desk's rail (wide web), as drawn (docs/design/mockups/guest-rework-2.html, section 3): the wordmark leads
 * home to Entdecken, the search field leads to Suche (the search tab, so Suche is no item of its own), then the four
 * destinations as the tabs' own triggers; at the foot the plan, while there is one, and the way to the app.
 */
export function GuestRail({ tabs }: { tabs: readonly WebTab[] }) {
  return (
    <View
      role="navigation"
      aria-label={t('common.mainNav')}
      style={{ width: manageLayout.nav, padding: space.md, gap: space.md, backgroundColor: colors.groupedBackground, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.separator }}>
      <TabTrigger name={tabs[0].name} asChild>
        <Home />
      </TabTrigger>
      <TabTrigger name="(search)" asChild>
        <SearchEntry />
      </TabTrigger>
      <View style={{ gap: space.xs }}>
        {tabs
          .filter((tab) => tab.name !== '(search)')
          .map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} asChild>
              <SideTab strong icon={tab.icon} label={tab.label} count={tab.badge} countLabel={tab.badge ? t('plans.badge', { count: tab.badge }) : undefined} />
            </TabTrigger>
          ))}
      </View>
      <View style={{ flex: 1 }} />
      <PlanCard />
      {/* The plan card above it comes and goes: it glides. */}
      <Animated.View layout={slide}>
        <AppCard />
      </Animated.View>
    </View>
  );
}

// The trigger's press switches the tab; its `href` stays out (see `SideTab`).
function Home({ onPress }: Pick<TabTriggerSlotProps, 'onPress'>) {
  return (
    <Touchable onPress={onPress} accessibilityRole="link" accessibilityLabel={t('feed.title')} style={{ minHeight: control.md, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: space.md }}>
      <BrandMark kind="wordmark" />
    </Touchable>
  );
}

/** The field that leads to Suche: it looks like the field there and wears its placeholder, and opens the tab that has the real one. */
function SearchEntry({ isFocused, onPress }: Pick<TabTriggerSlotProps, 'isFocused' | 'onPress'>) {
  return (
    <Touchable
      row
      onPress={(e) => {
        wantSearchFocus();
        onPress?.(e);
      }}
      accessibilityRole="link"
      accessibilityLabel={t('search.title')}
      aria-current={isFocused ? 'page' : undefined}
      style={{ minHeight: control.md, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: isFocused ? colors.fill : colors.surfaceRaised }}>
      <Icon name="search" color={colors.secondaryLabel} />
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} style={{ flex: 1 }}>
        {t('search.placeholder')}
      </ThemedText>
    </Touchable>
  );
}

/**
 * The plan at the rail's foot, the phone's plan tray at the desk: how many are in it, what is missing for a vote, and a
 * press opens the plan sheet (`/plan`) as the tray does. Only while something is in the plan.
 */
function PlanCard() {
  const router = useRouter();
  const count = usePlanCount();
  if (count === 0) return null;
  return (
    <Animated.View entering={fadeIn} exiting={fadeOut} accessibilityLiveRegion="polite">
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={`${t('plan.yours')}, ${t('plan.count', { count })}`}
        onPress={() => {
          haptic.select();
          learn('vote');
          router.push('/plan' as Href);
        }}
        style={{ padding: space.md, gap: space.xxs, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: brandSurface.ink }}>
        <RollingNumber value={count} variant="label" numberOfLines={1} style={{ color: brandSurface.onInk }}>
          {t('plan.count', { count })}
        </RollingNumber>
        <Swap id={count < VOTE ? 'one' : 'ready'}>
          <ThemedText variant="caption" style={{ color: brandSurface.onInkMuted }}>
            {count < VOTE ? t('plan.oneMore') : t('plan.ask')}
          </ThemedText>
        </Swap>
        <View style={{ flexDirection: 'row', gap: space.xs, marginTop: space.sm }}>
          {Array.from({ length: VOTE }, (_, i) => (
            <View
              key={i}
              style={{ width: space.xl, height: space.xs, borderRadius: radius.full, backgroundColor: i < count ? brandSurface.flamingo : brandSurface.inkFaint, transitionProperty: 'backgroundColor', transitionDuration: duration.press }}
            />
          ))}
        </View>
      </Touchable>
    </Animated.View>
  );
}
