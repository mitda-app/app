import * as QuickActions from 'expo-quick-actions';
import { useQuickActionRouting, type RouterAction } from 'expo-quick-actions/router';
import { useEffect } from 'react';

import { t } from '@/i18n';

// Long-press on the app icon (docs/design/SYSTEM_INTEGRATION.md "Quick actions"). Web: the package's no-op build.
// shortcut: Android shows them without icons (it needs drawable assets via the plugin's androidIcons), add icons if they look bare.
export function QuickActionRoutes() {
  useQuickActionRouting();
  useEffect(() => {
    QuickActions.setItems<RouterAction>([
      { id: 'surprise', title: t('quickActions.surprise'), icon: 'symbol:dice', params: { href: '/surprise' } },
      { id: 'plans', title: t('quickActions.plans'), icon: 'symbol:hand.wave', params: { href: '/plans' } },
      { id: 'search', title: t('quickActions.search'), icon: 'symbol:magnifyingglass', params: { href: '/search' } },
    ]).catch(() => {});
  }, []);
  return null;
}
