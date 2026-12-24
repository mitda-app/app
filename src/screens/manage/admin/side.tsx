import { usePathname, useRouter, type Href } from 'expo-router';
import { TabTrigger } from 'expo-router/ui';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { BrandMark } from '@/components/brand-mark';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, manageLayout, radius, space, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

import { GROUPS, pageAt, PAGES } from './pages';
import { DESTINATIONS, EXIT, tabOf } from './panes';
import { FrameSearch } from './search/frame';
import { signalText, useSignals, type Signal } from './signals';

type Page = (typeof PAGES)[number];

/** One page of the sidebar: icon, name, and what is up there. `onPress` comes from the tab's trigger where it is a tab. */
function Row({ page, on, signal, onPress }: { page: Page; on: boolean; signal?: Signal; onPress?: () => void }) {
  const brand = useBrand();
  const daily = page.group === 'daily';
  const name = t(page.label);
  return (
    <Touchable
      row
      accessibilityRole="link"
      aria-current={on ? 'page' : undefined}
      accessibilityLabel={signal ? `${name}, ${signalText(signal)}` : name}
      onPress={onPress}
      style={{
        minHeight: daily ? control.sm : manageLayout.navRow,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.md,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: on ? brand.selected : 'transparent',
      }}>
      <Icon name={page.icon} size={daily ? 'body' : 'inline'} color={on ? brand.onSelected : daily ? colors.label : colors.secondaryLabel} />
      <ThemedText variant={daily || on ? 'label' : 'subhead'} tone={daily ? 'label' : 'secondaryLabel'} numberOfLines={1} style={[{ flex: 1 }, on ? { color: brand.onSelected } : null]}>
        {name}
      </ThemedText>
      {signal ? <Badge label={countText(signal.count)} light={signal.kind} /> : null}
    </Touchable>
  );
}

/**
 * The desk's sidebar, in place of the tab bar (`WebTabs` `side`): the way out and the wordmark, search everywhere, then
 * every page of the admin area in its group (./pages.ts), with a number only where something broke (red) or waits
 * (yellow). The phone's tabs are the tabs' own triggers, so each keeps where it was; the other pages open in Mehr's
 * stack, one at a time.
 */
export function AdminSide() {
  const router = useRouter();
  const here = pageAt(usePathname());
  const { signals } = useSignals();
  return (
    // Above the screens beside it: the search panel opens over them.
    <View
      role="navigation"
      aria-label={t('manage.frame.nav.label')}
      style={{ width: manageLayout.nav, zIndex: 1, backgroundColor: colors.groupedBackground, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.separator }}>
      <View style={{ zIndex: 1, padding: space.md, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <IconButton icon="back" variant="plain" label={t('manage.frame.exit')} onPress={() => router.dismissTo(EXIT)} />
          <BrandMark kind="wordmark" />
        </View>
        <FrameSearch />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.sm, paddingBottom: space.lg, gap: space.md }}>
        {GROUPS.map((group) => (
          <View key={group}>
            {group === 'daily' ? null : (
              <ThemedText variant="captionStrong" tone="secondaryLabel" accessibilityRole="header" aria-level={2} style={{ paddingHorizontal: space.md, paddingBottom: space.xs }}>
                {t(`manage.frame.group.${group}`)}
              </ThemedText>
            )}
            {PAGES.filter((p) => p.group === group).map((page) => {
              const tab = DESTINATIONS.find((d) => d.key === page.key);
              const row = { page, on: page.key === here, signal: signals[page.key] };
              // Inside one stack the open page makes room for the next, so they never pile up; into another tab it is a
              // plain way there (`dismissTo` does nothing across tabs).
              const go = () => (tabOf(here) === tabOf(page.key) ? router.dismissTo(page.path as Href) : router.navigate(page.path as Href));
              // Already in its tab but on another page of it (Nachrichten in the Eingang's): the trigger alone would stay there.
              return tab && (here === page.key || tabOf(here) !== page.key) ? (
                <TabTrigger key={page.key} name={tab.tab} asChild>
                  <Row {...row} />
                </TabTrigger>
              ) : (
                <Row key={page.key} {...row} onPress={go} />
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
