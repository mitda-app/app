import { usePathname, useRouter, type Href } from 'expo-router';
import { TabTrigger } from 'expo-router/ui';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { BrandMark } from '@/components/brand-mark';
import { Icon } from '@/components/icon';
import { Fold } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, manageLayout, radius, space, useBrand, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

import { pageAt, PAGES, type PageKey } from './pages';
import { DESTINATIONS, EXIT, tabOf } from './panes';
import { FrameSearch } from './search/frame';
import { signalText, useSignals, type Signal } from './signals';

const DAILY = PAGES.filter((p) => p.group === 'daily');
const REST = PAGES.filter((p) => p.group !== 'daily');
const ALL = '/manage/admin/more';

/** One row of the sidebar: icon, name, and what is up there. `onPress` comes from the tab's trigger where it is a tab. */
function Row({ icon, name, hint, on, quiet, signal, onPress }: { icon: keyof typeof icons; name: string; hint?: string; on?: boolean; quiet?: boolean; signal?: Signal; onPress?: () => void }) {
  const brand = useBrand();
  const color = on ? brand.onSelected : quiet ? colors.secondaryLabel : colors.label;
  return (
    <Touchable
      row
      accessibilityRole="link"
      aria-current={on ? 'page' : undefined}
      accessibilityLabel={[name, hint, signal && signalText(signal)].filter(Boolean).join(', ')}
      onPress={onPress}
      style={{
        minHeight: control.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.md,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: on ? brand.selected : 'transparent',
      }}>
      <Icon name={icon} size="body" color={color} />
      <ThemedText variant="label" numberOfLines={1} style={{ flex: 1, color }}>
        {name}
      </ThemedText>
      {signal ? <Badge label={countText(signal.count)} light={signal.kind} /> : null}
    </Touchable>
  );
}

/**
 * The desk's sidebar, in place of the tab bar (`WebTabs` `side`): the wordmark, search everywhere, the five daily pages,
 * then only the pages where something broke (red) or waits (yellow); they leave once it is done. Every other page is in
 * "Alle Seiten" at the foot (Mehr's own screen, ./more.tsx), whose row carries the name of a quiet page while it is open.
 * The phone's tabs are the tabs' own triggers, so each keeps where it was; the other pages open in Mehr's stack, one at a time.
 */
export function AdminSide() {
  const router = useRouter();
  const path = usePathname();
  // Undefined on "Alle Seiten" itself.
  const here = path.startsWith(ALL) ? undefined : pageAt(path);
  const from = here ? tabOf(here) : 'more';
  const { signals } = useSignals();
  // Inside one stack the open page makes room for the next, so they never pile up; into another tab it is a plain way
  // there (`dismissTo` does nothing across tabs).
  const go = (to: string, tab: string) => (from === tab ? router.dismissTo(to as Href) : router.navigate(to as Href));
  const row = (page: (typeof PAGES)[number]) => {
    const props = { icon: page.icon, name: t(page.label), on: page.key === here, signal: signals[page.key as PageKey] };
    const tab = DESTINATIONS.find((d) => d.key === page.key);
    // Already in its tab but on another page of it (Nachrichten in the Eingang's): the trigger alone would stay there.
    return tab && (here === page.key || from !== page.key) ? (
      <TabTrigger key={page.key} name={tab.tab} asChild>
        <Row {...props} />
      </TabTrigger>
    ) : (
      <Row key={page.key} {...props} onPress={() => go(page.path, tabOf(page.key))} />
    );
  };
  const quiet = REST.find((p) => p.key === here && !signals[p.key]);
  const all = t('manage.frame.more.all');
  return (
    // Above the screens beside it: the search panel opens over them.
    <View
      role="navigation"
      aria-label={t('manage.frame.nav.label')}
      style={{ width: manageLayout.nav, zIndex: 1, backgroundColor: colors.groupedBackground, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.separator }}>
      <View style={{ zIndex: 1, padding: space.md, gap: space.md }}>
        <View style={{ minHeight: control.lg, justifyContent: 'center', paddingHorizontal: space.sm }}>
          <BrandMark kind="wordmark" />
        </View>
        <FrameSearch />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.sm, paddingBottom: space.md }}>
        {DAILY.map(row)}
        <Fold>
          {REST.some((p) => signals[p.key]) ? (
            <ThemedText variant="captionStrong" tone="secondaryLabel" accessibilityRole="header" aria-level={2} style={{ paddingHorizontal: space.md, paddingTop: space.lg, paddingBottom: space.xs }}>
              {t('manage.frame.more.needs')}
            </ThemedText>
          ) : null}
        </Fold>
        {/* Always in the order of ./pages.ts: a new signal opens its row and moves no other past it. */}
        {REST.map((page) => (
          <Fold key={page.key}>{signals[page.key] ? row(page) : null}</Fold>
        ))}
      </ScrollView>
      <View style={{ padding: space.sm }}>
        <Row icon="apps" name={quiet ? t(quiet.label) : all} hint={quiet && all} on={!here || !!quiet} onPress={() => go(ALL, 'more')} />
        <View style={{ height: StyleSheet.hairlineWidth, marginVertical: space.sm, backgroundColor: colors.separator }} />
        <Row icon="back" name={t('manage.frame.exit')} quiet onPress={() => router.dismissTo(EXIT)} />
      </View>
    </View>
  );
}
