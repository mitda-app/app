import * as QuickActions from 'expo-quick-actions';
import { useQuickActionRouting, type RouterAction } from 'expo-quick-actions/router';
import { useEffect } from 'react';

import { t } from '@/i18n';

// Long-press on the app icon (docs/design/SYSTEM_INTEGRATION.md "Quick actions"). Web: the package's no-op build.
// iOS: SF Symbol. Android: the adaptive icons app.json's expo-quick-actions androidIcons generates.
const icon = (symbol: string, id: string) => (process.env.EXPO_OS === 'ios' ? `symbol:${symbol}` : `shortcut_${id}`);

export function QuickActionRoutes() {
  useQuickActionRouting();
  useEffect(() => {
    QuickActions.setItems<RouterAction>([
      { id: 'surprise', title: t('quickActions.surprise'), icon: icon('dice', 'surprise'), params: { href: '/surprise' } },
      { id: 'plans', title: t('quickActions.plans'), icon: icon('hand.wave', 'plans'), params: { href: '/plans' } },
      { id: 'search', title: t('quickActions.search'), icon: icon('magnifyingglass', 'search'), params: { href: '/search' } },
    ]).catch(() => {});
  }, []);
  return null;
}
