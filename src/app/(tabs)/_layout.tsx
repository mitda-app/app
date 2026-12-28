import { NativeTabs } from 'expo-router/native-tabs';

import { AppInRail } from '@/components/app-banner';
import { WebTabs, type WebTab } from '@/components/web-tabs';
import { tabLabel, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { useDesk } from '@/screens/desk';
import { GuestRail } from '@/screens/desk/rail';
import { countText } from '@/utils/format';
import { usePlanCount } from '@/utils/plan-tray';

// The app opens on Entdecken, not whichever tab the navigator would pick.
export const unstable_settings = { anchor: '(feed)' };

export default function TabsLayout() {
  const brand = useBrand();
  // What is in the plan, on the Pläne tab, only while there is something.
  const planCount = usePlanCount();
  const desk = useDesk();
  if (process.env.EXPO_OS === 'web') {
    // The web's own bar (NativeTabs falls back to an unstyled pill there). Same tabs, same order, same Material icons.
    const tabs: WebTab[] = [
      { name: '(feed)', href: '/', icon: 'explore', label: t('feed.title') },
      { name: '(map)', href: '/map', icon: 'map', label: t('map.title') },
      { name: '(plans)', href: '/plans', icon: 'plans', label: t('plans.title'), badge: planCount },
      { name: '(account)', href: '/account', icon: 'account', label: t('account.title') },
      { name: '(search)', href: '/search', icon: 'search', label: t('search.title') },
    ];
    // At the desk the rail takes the bar's place (null keeps the bar in the same tree: no screen remounts), and its
    // foot carries the way to the app, so the tabs' pages drop the strip (`AppInRail`).
    return (
      <AppInRail.Provider value={desk}>
        <WebTabs tabs={tabs} side={desk ? <GuestRail tabs={tabs} /> : null} />
      </AppInRail.Provider>
    );
  }
  return (
    // Selected tab: the selected colour, not system blue. Android keeps its dynamic colours.
    <NativeTabs minimizeBehavior="onScrollDown" tintColor={process.env.EXPO_OS === 'android' ? undefined : brand.selected} labelStyle={tabLabel}>
      <NativeTabs.Trigger name="(feed)">
        <NativeTabs.Trigger.Icon sf="sparkles" md="explore" />
        <NativeTabs.Trigger.Label>{t('feed.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(map)">
        <NativeTabs.Trigger.Icon sf="map.fill" md="map" />
        <NativeTabs.Trigger.Label>{t('map.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* The hand: the brand's wave, and where your own plans live. */}
      <NativeTabs.Trigger name="(plans)">
        <NativeTabs.Trigger.Icon sf="hand.wave.fill" md="waving_hand" />
        <NativeTabs.Trigger.Label>{t('plans.title')}</NativeTabs.Trigger.Label>
        {/* No children when empty: expo-router ignores `hidden` once the badge has a value and would show "0". */}
        <NativeTabs.Trigger.Badge hidden={!planCount}>{planCount ? countText(planCount) : undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(account)">
        <NativeTabs.Trigger.Icon sf="person.crop.circle.fill" md="account_circle" />
        <NativeTabs.Trigger.Label>{t('account.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* iOS 26: the system's own search button, apart from the four tabs. Android and web: a fifth tab. */}
      <NativeTabs.Trigger name="(search)" role="search">
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        <NativeTabs.Trigger.Label>{t('search.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
