// The frame of a venue's own dashboard (docs/tech/ADMIN.md "Rework v4"): the tabs Heute, Programm, Nachrichten and
// Place, each with its own stack, the way out of a tab root and the venue switcher.
import { useQuery } from 'convex/react';
import { Slot, Stack, useRouter, type Href } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { roleCovers } from '@convex/lib/roles';
import { IconButton } from '@/components/icon-button';
import { PageMenu } from '@/components/page-menu';
import { ThemedView } from '@/components/themed-view';
import { WebTabs } from '@/components/web-tabs';
import { tabBarInset, useBrand, useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

const web = process.env.EXPO_OS === 'web';

/**
 * Who is looking at this venue. `staff`: only "Heute" is theirs (the server refuses the rest). `several`: there is
 * somewhere to switch to. `tabs`: the four tabs show (not for staff, not for `all`, the address of every venue's notices).
 */
export function useVenue(org: string) {
  const mine = useQuery(api.manage.myOrganizers);
  const membership = mine?.organizers.find((o) => o._id === org);
  const staff = !!membership && !roleCovers(membership.role, 'manager');
  const several = !!mine && (mine.organizers.length > 1 || mine.isAdmin);
  return { mine, membership, staff, several, tabs: org !== 'all' && !!mine && !staff };
}

/** /manage/[org]: the venue's tabs. Staff and `all` get the "Heute" stack alone, without a tab bar. */
export function VenueTabs({ org }: { org: string }) {
  const brand = useBrand();
  const { mine, tabs } = useVenue(org);
  // Asked here once for the badge; the conversation marks itself read when it opens.
  const unread = useQuery(api.threads.unread, tabs ? { organizerId: org } : 'skip') ?? 0;
  // Who it is decides which navigator there is: nothing is mounted before that is known, so no screen starts twice.
  if (org !== 'all' && !mine) return <ThemedView style={{ flex: 1 }} />;
  if (!tabs) return <Slot />;
  if (web) {
    return (
      <WebTabs
        tabs={[
          { name: '(today)', href: `/manage/${org}` as Href, icon: 'bolt', label: t('manage.shell.tab.today') },
          { name: '(program)', href: `/manage/${org}/events` as Href, icon: 'calendar', label: t('manage.shell.tab.program') },
          { name: '(messages)', href: `/manage/${org}/messages` as Href, icon: 'mail', label: t('manage.shell.tab.messages'), badge: unread, badgeLabel: t('manage.shell.tab.unread', { count: unread }) },
          { name: '(place)', href: `/manage/${org}/place` as Href, icon: 'store', label: t('manage.shell.tab.place') },
        ]}
      />
    );
  }
  return (
    // Same bar as the app's own tabs (src/app/(tabs)/_layout.tsx).
    <NativeTabs tintColor={process.env.EXPO_OS === 'android' ? undefined : brand.selected}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf={{ default: 'bolt', selected: 'bolt.fill' }} md="bolt" />
        <NativeTabs.Trigger.Label>{t('manage.shell.tab.today')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(program)">
        <NativeTabs.Trigger.Icon sf="calendar" md="event" />
        <NativeTabs.Trigger.Label>{t('manage.shell.tab.program')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(messages)">
        <NativeTabs.Trigger.Icon sf={{ default: 'envelope', selected: 'envelope.fill' }} md="mail" />
        <NativeTabs.Trigger.Label>{t('manage.shell.tab.messages')}</NativeTabs.Trigger.Label>
        {/* No children when empty: expo-router ignores `hidden` once the badge has a value and would show "0". */}
        <NativeTabs.Trigger.Badge hidden={!unread}>{unread ? String(unread) : undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(place)">
        <NativeTabs.Trigger.Icon sf={{ default: 'storefront', selected: 'storefront.fill' }} md="storefront" />
        <NativeTabs.Trigger.Label>{t('manage.shell.tab.place')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

/**
 * The stack of one tab. `root`: the route name of the tab's first page, `path`: its address under /manage/<org>.
 * The first screen of a stack has no back entry, so it gets a leading button: on the tab's root the way out of this
 * venue, on any other page (opened by a link from outside the tab) the way to the tab's root.
 */
export function VenueStack({ org, root, path = '' }: { org: string; root: string; path?: string }) {
  const options = useStackScreenOptions();
  const { staff, tabs } = useVenue(org);
  // Staff have "Heute" only, and `all` has no venue to go home to.
  const home = org === 'all' ? undefined : (`/manage/${org}${staff ? '' : path}` as Href);
  const stack = (
    <Stack
      screenOptions={({ route, navigation }) => {
        const first = navigation.getState().routes[0]?.key === route.key;
        if (!first) return options;
        return { ...options, headerLeft: () => <Leading org={org} home={route.name === root ? undefined : home} /> };
      }}
    />
  );
  // The web's tab bar lies over the page (web-tabs.tsx): every page of a tab ends above it, forms with their button too.
  return web && tabs ? <View style={{ flex: 1, paddingBottom: tabBarInset }}>{stack}</View> : stack;
}

/** `home`: back to the tab's root. Without it: out of this venue, to the list (several venues, admins) or into the app. */
function Leading({ org, home }: { org: string; home?: Href }) {
  const router = useRouter();
  const { several } = useVenue(org);
  if (home) return <IconButton icon="back" variant="plain" label={t('common.goBack')} onPress={() => router.replace(home)} />;
  const list = several || org === 'all';
  return (
    <IconButton
      icon="close"
      variant="plain"
      label={t(list ? 'manage.shell.leave.list' : 'manage.shell.leave.app')}
      // Pops back to where the dashboard was opened from when that is in the history, and goes there otherwise.
      onPress={() => router.dismissTo((list ? '/manage' : '/account') as Href)}
    />
  );
}

/** The ··· of a tab root: the other venues, the list of all, the admin area. Only with somewhere to switch to. */
export function VenueMenu({ org }: { org: string }) {
  const router = useRouter();
  const { mine, several } = useVenue(org);
  if (!mine || !several) return null;
  return (
    <PageMenu
      items={[
        ...mine.organizers.filter((o) => o._id !== org).map((o) => ({ title: o.name, icon: 'store' as const, onPress: () => router.replace(`/manage/${o._id}` as Href) })),
        { title: t('manage.shell.allVenues'), icon: 'list' as const, onPress: () => router.dismissTo('/manage' as Href) },
        ...(mine.isAdmin ? [{ title: t('manage.shell.admin'), icon: 'admin' as const, onPress: () => router.push('/manage/admin' as Href) }] : []),
      ]}
    />
  );
}
