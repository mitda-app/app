// The frame of a venue's own dashboard (docs/tech/MANAGE.md "Guided"): the tabs Heute, Bar, Programm, Place and Hilfe,
// each with its own stack, the way out of a tab root and the venue switcher. The desk has a sidebar instead of the bar.
import { useQuery } from 'convex/react';
import { Slot, Stack, useRouter, type Href } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { createContext, useContext } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { roleCovers } from '@convex/lib/roles';
import { BarLeading } from '@/components/bar-leading';
import { IconButton } from '@/components/icon-button';
import { PageMenu, type PageMenuItem } from '@/components/page-menu';
import { TextScale } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebTabs, type WebTab } from '@/components/web-tabs';
import { tabBarInset, tabLabel, useBrand, useStackScreenOptions } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

import { LARGER, useLarge } from '../guided/device';
import { VenueSide } from '../guided/side';
import { useWide } from '../page';
import { TermsGate } from './terms';

const web = process.env.EXPO_OS === 'web';
const ios = process.env.EXPO_OS === 'ios';

/**
 * Who is looking at this venue. `staff`: only "Heute" is theirs (the server refuses the rest). `several`: there is
 * somewhere to switch to. `tabs`: the five tabs show (not for staff, not for `all`, the address of every venue's notices).
 */
export function useVenue(org: string) {
  const mine = useQuery(api.manage.myOrganizers);
  const membership = mine?.organizers.find((o) => o._id === org);
  const staff = !!membership && !roleCovers(membership.role, 'manager');
  const several = !!mine && (mine.organizers.length > 1 || mine.isAdmin);
  return { mine, membership, staff, several, tabs: org !== 'all' && !!mine && !staff };
}

/**
 * The venue of /manage/[org], from its layout. Pages read it here, not from their own params: a tab's root that the
 * navigator mounts as an anchor (opening a deal's editor from the admin area mounts "Heute" too) gets no `org` of its own.
 */
export const VenueOrg = createContext<string | undefined>(undefined);
export const useOrg = () => {
  const org = useContext(VenueOrg);
  if (!org) throw new Error('useOrg outside /manage/[org]');
  return org;
};

/** /manage/[org]: the venue's tabs. Staff and `all` get the "Heute" stack alone, without a tab bar. "Größere Schrift" holds for all of it. */
export function VenueTabs({ org }: { org: string }) {
  const large = useLarge();
  return (
    <TextScale.Provider value={large ? LARGER : 1}>
      <Tabs org={org} />
    </TextScale.Provider>
  );
}

function Tabs({ org }: { org: string }) {
  const wide = useWide();
  const brand = useBrand();
  const { mine, membership, staff, tabs } = useVenue(org);
  const due = membership?.terms;
  const from = due?.from;
  // Only a running notice period needs a clock.
  const now = useNow(60_000, !!from);
  // Asked here once for the badge; the conversation marks itself read when it opens.
  const unread = useQuery(api.threads.unread, tabs ? { organizerId: org } : 'skip') ?? 0;
  // Who it is decides which navigator there is: nothing is mounted before that is known, so no screen starts twice.
  if (org !== 'all' && !mine) return <ThemedView style={{ flex: 1 }} />;
  // Staff keep "Heute": redeeming at the door must never wait for paperwork.
  if (due && !staff && from != null && from <= now) return <TermsGate org={org} name={membership.name} owner={membership.role === 'owner'} due={due} />;
  if (!tabs) return <Slot />;
  if (web) {
    const items: WebTab[] = [
      { name: '(today)', href: `/manage/${org}` as Href, icon: 'home', label: t('manage.shell.tab.today') },
      { name: '(bar)', href: `/manage/${org}/bar` as Href, icon: 'catPub', label: t('manage.guided.tab.bar') },
      { name: '(program)', href: `/manage/${org}/events` as Href, icon: 'calendar', label: t('manage.shell.tab.program') },
      { name: '(place)', href: `/manage/${org}/place` as Href, icon: 'store', label: t('manage.shell.tab.place') },
      { name: '(help)', href: `/manage/${org}/help` as Href, icon: 'help', label: t('manage.guided.tab.help'), badge: unread, badgeLabel: t('manage.shell.tab.unread', { count: unread }) },
    ];
    return <WebTabs tabs={items} side={wide ? <VenueSide name={membership?.name ?? t('manage.shell.title')} tabs={items} /> : null} />;
  }
  return (
    // Same bar as the app's own tabs (src/app/(tabs)/_layout.tsx).
    <NativeTabs tintColor={process.env.EXPO_OS === 'android' ? undefined : brand.selected} labelStyle={tabLabel}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
        <NativeTabs.Trigger.Label>{t('manage.shell.tab.today')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(bar)">
        <NativeTabs.Trigger.Icon sf="mug.fill" md="sports_bar" />
        <NativeTabs.Trigger.Label>{t('manage.guided.tab.bar')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(program)">
        <NativeTabs.Trigger.Icon sf="calendar" md="event" />
        <NativeTabs.Trigger.Label>{t('manage.shell.tab.program')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(place)">
        <NativeTabs.Trigger.Icon sf="storefront.fill" md="storefront" />
        <NativeTabs.Trigger.Label>{t('manage.shell.tab.place')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(help)">
        <NativeTabs.Trigger.Icon sf="questionmark.circle.fill" md="help" />
        <NativeTabs.Trigger.Label>{t('manage.guided.tab.help')}</NativeTabs.Trigger.Label>
        {/* No children when empty: expo-router ignores `hidden` once the badge has a value and would show "0". */}
        <NativeTabs.Trigger.Badge hidden={!unread}>{unread ? countText(unread) : undefined}</NativeTabs.Trigger.Badge>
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
  const wide = useWide();
  // Staff have "Heute" only, and `all` has no venue to go home to.
  const home = org === 'all' ? undefined : (`/manage/${org}${staff ? '' : path}` as Href);
  const stack = (
    <Stack
      screenOptions={({ route, navigation }) => {
        const first = navigation.getState().routes[0]?.key === route.key;
        // iOS: a tab root sets the bar's own button itself (`VenueMenu`, on every tab root).
        if (!first || (ios && route.name === root)) return options;
        return { ...options, headerLeft: () => <Leading org={org} home={route.name === root ? undefined : home} /> };
      }}
    />
  );
  // The web's tab bar lies over the page (web-tabs.tsx): every page of a tab ends above it, forms with their button too. The desk has the sidebar.
  return web && tabs && !wide ? <View style={{ flex: 1, paddingBottom: tabBarInset }}>{stack}</View> : stack;
}

/** `home`: back to the tab's root. Without it: out of this venue, to the list (several venues, admins) or into the app. */
function Leading({ org, home }: { org: string; home?: Href }) {
  const router = useRouter();
  const leave = useLeave(org);
  if (home) return <IconButton icon="back" variant="plain" label={t('common.goBack')} onPress={() => router.replace(home)} />;
  return <IconButton icon="close" variant="plain" {...leave} />;
}

/** Out of this venue: to the list (several venues, admins) or into the app. */
function useLeave(org: string) {
  const router = useRouter();
  const { several } = useVenue(org);
  const list = several || org === 'all';
  return {
    label: t(list ? 'manage.shell.leave.list' : 'manage.shell.leave.app'),
    // Pops back to where the dashboard was opened from when that is in the history, and goes there otherwise.
    onPress: () => router.dismissTo((list ? '/manage' : '/account') as Href),
  };
}

/**
 * The bar of a tab root: the way out, the blue "+" with everything a venue can make (not for staff, who only redeem),
 * and the ··· with the other venues, the list of all and the admin area when there is somewhere to switch to.
 */
export function VenueMenu({ org, bell }: { org: string; /** "Heute": the venue's notices as a bar button. */ bell?: boolean }) {
  const router = useRouter();
  const { mine, several, tabs } = useVenue(org);
  const unread = useQuery(api.notify.unreadCount, bell && tabs ? {} : 'skip') ?? 0;
  const notices = bell && tabs ? { count: unread, label: unread > 0 ? t('manage.shell.activityUnread', { n: countText(unread) }) : t('manage.shell.activity'), onPress: () => router.push(`/manage/${org}/activity` as Href) } : undefined;
  const leave = useLeave(org);
  // Pages of another tab land over that tab's root, so there is a way back.
  const make = (title: string, icon: PageMenuItem['icon'], path: string): PageMenuItem => ({ title, icon, onPress: () => router.push(`/manage/${org}/${path}` as Href, { withAnchor: true }) });
  // A deal needs a Place: an organizer without one is offered events only.
  const placeless = useQuery(api.manage.places, tabs ? { organizerId: org } : 'skip')?.length === 0;
  const add = tabs
    ? [
        make(t('manage.shell.add.event'), 'calendar', 'event/new'),
        ...(placeless ? [] : [make(t('manage.shell.add.deal'), 'deal', 'deal/new'), make(t('manage.shell.tonightCta'), 'bolt', 'deal/new?preset=tonight')]),
        make(t('manage.shell.add.series'), 'repeat', 'series/new'),
      ]
    : undefined;
  const switchTo =
    mine && several
      ? [
          ...mine.organizers.filter((o) => o._id !== org).map((o) => ({ title: o.name, icon: 'store' as const, onPress: () => router.replace(`/manage/${o._id}` as Href) })),
          { title: t('manage.shell.allVenues'), icon: 'list' as const, onPress: () => router.dismissTo('/manage' as Href) },
          ...(mine.isAdmin ? [{ title: t('manage.shell.admin'), icon: 'admin' as const, onPress: () => router.push('/manage/admin' as Href) }] : []),
        ]
      : [];
  return (
    <>
      <BarLeading icon="close" {...leave} />
      {add || switchTo.length || notices ? <PageMenu items={switchTo} add={add} bell={notices} /> : null}
    </>
  );
}
