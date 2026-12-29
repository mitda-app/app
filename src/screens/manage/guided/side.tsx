// The desk's sidebar of Mein Place (docs/tech/MANAGE.md "Guided"), in place of the bottom bar: the same five pages, by name.
import { TabTrigger } from 'expo-router/ui';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SideTab, type WebTab } from '@/components/web-tabs';
import { colors, manageLayout, space } from '@/constants/theme';
import { t } from '@/i18n';

export function VenueSide({ name, tabs }: { name: string; tabs: readonly WebTab[] }) {
  return (
    <View
      role="navigation"
      aria-label={t('manage.frame.nav.label')}
      style={{ width: manageLayout.nav, paddingHorizontal: space.sm, paddingVertical: space.lg, gap: space.lg, backgroundColor: colors.groupedBackground, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.separator }}>
      <ThemedText variant="displayStub" numberOfLines={2} style={{ paddingHorizontal: space.md }}>
        {name}
      </ThemedText>
      <View style={{ gap: space.xs }}>
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} asChild>
            <SideTab strong icon={tab.icon} label={tab.label} count={tab.badge} countLabel={tab.badgeLabel} />
          </TabTrigger>
        ))}
      </View>
    </View>
  );
}
