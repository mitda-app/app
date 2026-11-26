import { NativeTabs } from 'expo-router/native-tabs';

import { t } from '@/i18n';

export default function TabsLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="(feed)">
        <NativeTabs.Trigger.Icon sf="sparkles" md="explore" />
        <NativeTabs.Trigger.Label>{t('feed.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(map)">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>{t('map.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* The hand: the brand's wave, and where your own plans live. */}
      <NativeTabs.Trigger name="(plans)">
        <NativeTabs.Trigger.Icon sf={{ default: 'hand.wave', selected: 'hand.wave.fill' }} md="waving_hand" />
        <NativeTabs.Trigger.Label>{t('plans.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(account)">
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
        <NativeTabs.Trigger.Label>{t('account.title')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
