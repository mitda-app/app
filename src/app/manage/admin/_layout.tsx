import type { Href } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';

import { WebTabs } from '@/components/web-tabs';
import { icons, tabLabel, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { DESTINATIONS, ThingHost, useDesk } from '@/screens/manage/admin/panes';
import { AdminSide } from '@/screens/manage/admin/side';
import { useSignals } from '@/screens/manage/admin/signals';
import { showThing } from '@/screens/manage/admin/things';
import { countText } from '@/utils/format';

// The admin area opens on Heute.
export const unstable_settings = { anchor: '(today)' };

/**
 * /manage/admin: five destinations, each a group with its own stack (docs/tech/ADMIN.md "Rework v5"). Tabs on a phone,
 * built like the app's own (app/(tabs)/_layout.tsx); on wide web the sidebar takes the bar's place.
 */
export default function AdminLayout() {
  return (
    <ThingHost value={showThing}>
      <Tabs />
    </ThingHost>
  );
}

function Tabs() {
  const brand = useBrand();
  const { digest, problems } = useSignals();
  const waiting = digest?.total ?? 0;
  const broken = problems.length;
  const wide = useDesk();
  if (process.env.EXPO_OS === 'web') {
    return (
      <WebTabs
        side={wide ? <AdminSide /> : null}
        tabs={DESTINATIONS.map((d) => ({
          name: d.tab,
          href: d.path as Href,
          icon: d.icon,
          label: t(`manage.frame.nav.${d.key}`),
          badge: d.key === 'inbox' ? waiting : d.key === 'today' ? broken : undefined,
          badgeLabel: d.key === 'today' ? t('manage.today.signal.act', { count: broken }) : t('manage.frame.waiting', { count: waiting }),
        }))}
      />
    );
  }
  return (
    <NativeTabs minimizeBehavior="onScrollDown" tintColor={process.env.EXPO_OS === 'android' ? undefined : brand.selected} labelStyle={tabLabel}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf={icons.home.ios} md={icons.home.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.today')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Badge hidden={!broken}>{broken ? countText(broken) : undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(inbox)">
        <NativeTabs.Trigger.Icon sf={icons.inbox.ios} md={icons.inbox.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.inbox')}</NativeTabs.Trigger.Label>
        {/* No children when empty: expo-router ignores `hidden` once the badge has a value and would show "0". */}
        <NativeTabs.Trigger.Badge hidden={!waiting}>{waiting ? countText(waiting) : undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(program)">
        <NativeTabs.Trigger.Icon sf={icons.calendar.ios} md={icons.calendar.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.program')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(venues)">
        <NativeTabs.Trigger.Icon sf={icons.store.ios} md={icons.store.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.organizers')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(more)">
        <NativeTabs.Trigger.Icon sf={icons.more.ios} md={icons.more.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.more')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
