import { useQuery } from 'convex/react';
import { Stack, useLocalSearchParams, useNavigation, useRoute, useRouter, type Href } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Fragment, useEffect, useRef, useState, type ComponentRef, type ComponentType, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedRef, useScrollViewOffset } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { MIN } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Fab } from '@/components/fab';
import { SectionHeader } from '@/components/card';
import { ListRow, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { MenuPill } from '@/components/menu-pill';
import { pageBottom, pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { ScreenTitle } from '@/components/screen-title';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, control, fab as fabSize, manageLayout, MaxWideWidth, noBarTitle, radius, space, stagger, type, useStackScreenOptions, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

import { Actions, useWide as useWidePage } from '../page';
import { AdminBar } from './search/bar';
import { FrameSearch } from './search/frame';

// The row kit lives with the rest of the dashboard's page kit.
export { ListSkeleton, Submit, Thumb, ThumbIcon } from '../page';

/**
 * The five destinations (docs/tech/ADMIN.md "Rework v4"): tabs on a phone, the sidebar at the desk. `tab`: its route
 * group under app/manage/admin, `root`: the name of the group's first screen in its stack, `path`: its address.
 */
export const DESTINATIONS = [
  { key: 'inbox', tab: '(inbox)', root: 'index', path: '/manage/admin', icon: 'inbox' },
  { key: 'program', tab: '(program)', root: 'program', path: '/manage/admin/program', icon: 'calendar' },
  { key: 'organizers', tab: '(venues)', root: 'organizers', path: '/manage/admin/organizers', icon: 'store' },
  { key: 'numbers', tab: '(numbers)', root: 'numbers', path: '/manage/admin/numbers', icon: 'chart' },
  { key: 'more', tab: '(more)', root: 'more', path: '/manage/admin/more', icon: 'more' },
] as const satisfies readonly { key: string; tab: string; root: string; path: string; icon: keyof typeof icons }[];
type Destination = (typeof DESTINATIONS)[number];

// Where each screen lives. `content` and `finds` are the old pages' keys, kept for the screens that still say them.
const HOME = {
  inbox: 'inbox',
  finds: 'inbox',
  program: 'program',
  content: 'program',
  organizers: 'organizers',
  numbers: 'numbers',
  more: 'more',
  users: 'more',
  drop: 'more',
  announcements: 'more',
  guides: 'more',
  links: 'more',
  replies: 'more',
  log: 'more',
  sources: 'more',
  flags: 'more',
} as const satisfies Record<string, Destination['key']>;
export type SectionKey = keyof typeof HOME;

const ROOTS: ReadonlySet<string> = new Set(DESTINATIONS.map((d) => d.root));
const EXIT = '/manage' as Href;

/**
 * How many inbox entries wait (the digest's count; `inbox.list` is too heavy for a badge). The clock goes by the
 * minute, so the screens opened in the same minute share one subscription.
 */
export function useWaiting() {
  const [now] = useState(() => Math.floor(Date.now() / MIN) * MIN);
  return useQuery(api.digest.today, { now })?.total ?? 0;
}

/** The desk: sidebar, list and detail side by side. shortcut: web only (a native header would need its own insets per column); add iPad when admins ask for it. */
export function useWide() {
  const wide = useWidePage();
  return process.env.EXPO_OS === 'web' && wide;
}

/** The stack of one admin tab (app/manage/admin/(…)/_layout.tsx). The desk has no bar: the sidebar leads, titles are in the content. */
export function AdminStack() {
  const options = useStackScreenOptions();
  const wide = useWide();
  return <Stack screenOptions={{ ...options, headerShown: !wide }} />;
}

/**
 * Selection of a list screen. Desk: the detail sits beside the list and the address holds the pick (`?id=` on the
 * list's route, the segment on `…/[id]`), so reload and the browser's back keep it. Phone: the same detail is a stack
 * push to `path(id)`. `initial`: the pick the route was opened with.
 */
export function useSelection(initial: string | undefined, path: (id: string) => string) {
  const wide = useWide();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const pinned = useRoute().name.endsWith('[id]');
  const pick = (id: string | undefined) => {
    if (id || !pinned) return router.setParams({ id } as object);
    // The thing is gone and this address names it: leave the address.
    if (router.canGoBack()) router.back();
    else router.replace(DESTINATIONS[0].path as Href);
  };
  return {
    wide,
    selected: wide ? (params.id ?? initial) : undefined,
    open: (id: string) => (wide ? pick(id) : router.push(path(id) as Href)),
    /** After a create: show the new entry in place of the form. */
    swap: (id: string) => (wide ? pick(id) : router.replace(path(id) as Href)),
    /** After a save or delete: the desk keeps or clears the pane, the phone goes back to the list. */
    done: (clear?: boolean) => (wide ? clear && pick(undefined) : router.back()),
  };
}

// A column of the desk: the page's padding, section gap and room at the end, without its width cap.
const scroll = { padding: pageContent.padding, paddingBottom: pageBottom, gap: pageContent.gap } as const;
const divider = { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator } as const;

/**
 * Frame of every admin screen, inside the stack of its tab. Phone: one scrolling column under the native bar, whose
 * buttons search everything (`/manage/admin/search`) and, at a tab's first screen, lead out of the admin area.
 * Desk (wide web, beside `AdminSide`): no bar; the screen and, when `detail` is passed (null = nothing picked yet),
 * the detail beside it. Programm keeps the room for its week and shows the pick in a side column; every other list is
 * the narrow column and the pick gets the room.
 * `section`: the page this is, which says the tab it lives in (none: the search page).
 * `hero`: the inbox shows its title in the display font instead of the bar; every other screen keeps the bar title.
 * `accessory`: the screen's own control, next to the title in the content or as the first row.
 * `add`: a list's "Neu". On an Android phone the extended FAB, bottom right, folded to its icon while the list
 * scrolls down and unfolded when it scrolls up (M3 Expressive); elsewhere a tonal button where `accessory` goes.
 */
export function AdminScreen({
  title,
  section,
  hero,
  accessory: own,
  add,
  detail,
  fill,
  children,
}: {
  title: string;
  section?: SectionKey;
  hero?: boolean;
  accessory?: ReactNode;
  add?: { label: string; onPress: () => void };
  detail?: ReactNode;
  /** The content fills the screen and scrolls by itself (a conversation with its pinned bar): no page scroll, no title in the content. */
  fill?: boolean;
  children: ReactNode;
}) {
  const wide = useWide();
  const floating = process.env.EXPO_OS === 'android' && !wide ? add : undefined;
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(scrollRef);
  const [unfolded, setUnfolded] = useState(true);
  useAnimatedReaction(
    () => scrollY.get(),
    (now, before) => {
      if (before === null || now === before) return;
      // Folds while the list moves down, unfolds as soon as it moves back up (or is back at the top).
      const next = now < before || now <= 0;
      if (next !== unfolded) scheduleOnRN(setUnfolded, next);
    },
  );
  const router = useRouter();
  const route = useRoute();
  const navigation = useNavigation();
  const home = DESTINATIONS.find((d) => d.key === HOME[section ?? 'more']) ?? DESTINATIONS[0];
  const root = ROOTS.has(route.name);
  // Reached from another tab or by a link: nothing below it in this tab's stack, so the bar would have no way back.
  const orphan = !root && navigation.getState()?.routes[0]?.key === route.key;
  const up = () => router.replace(home.path as Href);
  const leading = root
    ? { label: t('manage.frame.exit'), onPress: () => router.dismissTo(EXIT) }
    : orphan
      ? { label: t(`manage.frame.nav.${home.key}`), onPress: up }
      : undefined;
  const accessory = add && !floating ? <Button variant="tonal" icon="add" label={add.label} onPress={add.onPress} /> : own;
  const inContent = hero || wide;
  const body = (
    <>
      {wide && !root ? (
        <Actions>
          <Button variant="plain" icon="back" label={t('common.goBack')} onPress={() => (router.canGoBack() ? router.back() : up())} />
        </Actions>
      ) : null}
      {inContent ? <ScreenTitle accessory={accessory}>{title}</ScreenTitle> : accessory ? <Actions>{accessory}</Actions> : null}
      {children}
    </>
  );
  const side = home.key === 'program';
  return (
    <ThemedView style={{ flex: 1 }}>
      {/* `title` still names the browser tab and the back entry. */}
      <Stack.Screen options={{ title, headerTitle: hero ? noBarTitle : title }} />
      {wide ? null : <AdminBar search={section !== undefined} leading={leading} />}
      {fill ? (
        <View style={{ flex: 1, width: '100%', maxWidth: MaxWideWidth }}>{children}</View>
      ) : wide ? (
        <View style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: MaxWideWidth }}>
          <ScrollView style={detail === undefined || side ? { flex: 1 } : { width: manageLayout.list, flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={scroll}>
            {body}
          </ScrollView>
          {detail === undefined ? null : (
            <ScrollView style={side ? [divider, { width: manageLayout.side, flexGrow: 0 }] : [divider, { flex: 1 }]} keyboardShouldPersistTaps="handled" contentContainerStyle={scroll}>
              {detail ?? <Message icon="edit" title={t('manage.admin.pickTitle')} body={t('manage.admin.pick')} />}
            </ScrollView>
          )}
        </View>
      ) : (
        <Animated.ScrollView
          ref={scrollRef}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          // The last row clears the FAB.
          contentContainerStyle={floating ? [pageContent, { paddingBottom: pageBottom + fabSize.size }] : pageContent}>
          {body}
        </Animated.ScrollView>
      )}
      {floating ? (
        // The tab bar below takes the navigation bar's inset itself, as under the feed's plan tray.
        <View pointerEvents="box-none" style={{ position: 'absolute', right: space.lg, bottom: space.lg }}>
          <Fab icon="add" label={floating.label} expanded={unfolded} onPress={floating.onPress} />
        </View>
      ) : null}
    </ThemedView>
  );
}

/**
 * The desk's sidebar, in place of the tab bar (`WebTabs` `side`, so its rows are the tabs' own triggers): the way out
 * and the wordmark, search everywhere, the four destinations with what waits in the Eingang, and Mehr set apart at the end.
 */
export function AdminSide() {
  const router = useRouter();
  const waiting = useWaiting();
  return (
    // Above the screens beside it: the search panel opens over them.
    <View
      role="navigation"
      aria-label={t('manage.frame.nav.label')}
      style={{ width: manageLayout.nav, zIndex: 1, padding: space.md, gap: space.md, backgroundColor: colors.groupedBackground, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.separator }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <IconButton icon="back" variant="plain" label={t('manage.frame.exit')} onPress={() => router.dismissTo(EXIT)} />
        <BrandMark kind="wordmark" />
      </View>
      <FrameSearch />
      <View style={{ flex: 1, gap: space.xs }}>
        {DESTINATIONS.map((d) => (
          <Fragment key={d.key}>
            {d.key === 'more' ? <View style={{ flex: 1 }} /> : null}
            <TabTrigger name={d.tab} asChild>
              <SideItem icon={d.icon} label={t(`manage.frame.nav.${d.key}`)} count={d.key === 'inbox' ? waiting : 0} />
            </TabTrigger>
          </Fragment>
        ))}
      </View>
    </View>
  );
}

// The trigger's press switches the tab. Its `href` stays out: `Touchable` would turn it into a link that pushes.
function SideItem({ icon, label, count, isFocused, onPress, onLongPress }: Pick<TabTriggerSlotProps, 'isFocused' | 'onPress' | 'onLongPress'> & { icon: keyof typeof icons; label: string; count: number }) {
  return (
    <Touchable
      row
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="link"
      aria-current={isFocused ? 'page' : undefined}
      aria-label={count ? `${label}, ${t('manage.frame.waiting', { count })}` : undefined}
      style={{
        minHeight: control.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.md,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: isFocused ? colors.fill : 'transparent',
      }}>
      <Icon name={icon} color={isFocused ? colors.label : colors.secondaryLabel} />
      <ThemedText variant={isFocused ? 'label' : 'subhead'} tone={isFocused ? 'label' : 'secondaryLabel'} numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </ThemedText>
      {count > 0 ? <Badge label={countText(count)} /> : null}
    </Touchable>
  );
}

/** The name of what a pane or a pushed detail screen shows (the bar carries the screen's name, "Venue"). */
export function DetailTitle({ children }: { children: string }) {
  return <SectionHeader title={children} level="editorial" />;
}

/**
 * Search input. Reports while typing (250 ms after the last key) and at once on Enter; Escape clears it, and leaves it
 * when it is empty. Focused on open where there is a keyboard anyway (wide web), unless `autoFocus` says otherwise.
 * `initial`: the text it starts with (a link's `?q=`). `onKey`: a key press goes there first (web: arrows, Enter);
 * true means it was handled. `hint`: the shortcut that leads here, shown while the field is empty.
 */
export function SearchField({
  label,
  onSearch,
  initial = '',
  autoFocus,
  inputRef,
  onKey,
  onFocus,
  onBlur,
  hint,
}: {
  label: string;
  onSearch: (text: string) => void;
  initial?: string;
  autoFocus?: boolean;
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
  onKey?: (key: string) => boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  hint?: string;
}) {
  const wide = useWide();
  const own = useRef<ComponentRef<typeof TextInput>>(null);
  const ref = inputRef ?? own;
  const [text, setText] = useState(initial);
  useEffect(() => {
    const timer = setTimeout(() => onSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text, onSearch]);
  return (
    <View
      style={{
        minHeight: control.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingHorizontal: space.md,
        borderRadius: radius.full,
        backgroundColor: colors.fill,
      }}>
      <Icon name="search" size="inline" color={colors.secondaryLabel} />
      <TextInput
        ref={ref}
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => onSearch(text.trim())}
        onKeyPress={(e) => {
          const key = e.nativeEvent.key;
          if (onKey?.(key)) return e.preventDefault();
          if (key !== 'Escape') return;
          if (!text) return ref.current?.blur();
          setText('');
          onSearch('');
        }}
        onFocus={onFocus}
        onBlur={onBlur}
        placeholder={label}
        placeholderTextColor={colors.tertiaryLabel}
        aria-label={label}
        role="searchbox"
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus ?? wide}
        clearButtonMode="while-editing"
        style={[type.body, { flex: 1, minWidth: 0, minHeight: control.md, color: colors.label }]}
      />
      {hint && !text ? (
        <ThemedText variant="caption" tone="secondaryLabel" aria-hidden>
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** List row of the admin lists: picture, two lines, status badges, an optional menu. Belongs inside a `Section`. */
export function ItemRow({
  thumb,
  title,
  subtitle,
  badges = [],
  onPress,
  selected,
  trailing,
}: {
  thumb?: ReactNode;
  title: string;
  subtitle?: string;
  badges?: (BadgeSpec | undefined | null | false)[];
  onPress?: () => void;
  selected?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <ListRow
      leading={thumb}
      title={title}
      subtitle={subtitle}
      badges={badges.filter((b): b is BadgeSpec => !!b)}
      onPress={onPress}
      // Only a pressable row announces whether it is the open one.
      selected={onPress ? !!selected : undefined}
      trailing={trailing}
    />
  );
}

export type Line = string | false | null | undefined;
/** The facts of a row on one line: "Venue · Kontakt", empty parts left out. */
export const dots = (...parts: Line[]) => parts.filter(Boolean).join(' · ');

/** What a detail (pane on wide, pushed screen on the phone) gets from `useSelection`. `id` may be `'new'`. */
export type PaneProps = { id: string; swap: (id: string) => void; done: (clear?: boolean) => void };

/**
 * The route of a list screen with a detail: on the phone a picked entry (`selected`, may be `'new'`) is its own pushed
 * screen named `title`; otherwise the `list`, which shows the detail beside it on wide web.
 */
export function ListOrDetail({
  selected,
  path,
  section,
  title,
  pane: Pane,
  list,
}: {
  selected?: string;
  path: (id: string) => string;
  section: SectionKey;
  title: string;
  pane: ComponentType<PaneProps>;
  list: ReactNode;
}) {
  const { wide, swap, done } = useSelection(selected, path);
  // A desk address (`?id=` on a tab's first screen) opened on a phone: the list, or there would be no way to it.
  const root = ROOTS.has(useRoute().name);
  if (!selected || wide || root) return list;
  return (
    <AdminScreen title={title} section={section}>
      <Pane id={selected} swap={swap} done={done} />
    </AdminScreen>
  );
}

/**
 * A row of a long admin list: only the first `stagger.max` arrive (`StaggerIn`); the rest are just there, without a
 * shared value and an animated style each.
 */
export function StaggerRow({ index, children }: { index: number; children: ReactNode }) {
  return index < stagger.max ? <StaggerIn index={index}>{children}</StaggerIn> : children;
}

/** Rows of a long list mounted at once; the next ones come with `MoreRow`. */
export const LIST_STEP = 30;

/**
 * A long list mounts only its first rows (owner, 2026-12-01: "so many entries get loaded or rerendered"): `shown` is
 * what to render, `rest` how many wait, `more` mounts the next step. Worked lists (the Eingang) refill from below as
 * rows are decided. Key the component by its filter if a new filter should start at the top again.
 */
export function useShown<T>(rows: readonly T[], step = LIST_STEP) {
  const [count, setCount] = useState(step);
  return { shown: rows.length > count ? rows.slice(0, count) : rows, rest: Math.max(0, rows.length - count), more: () => setCount(count + step) };
}

/** The last row of such a list, inside its `Section`. Render it only while `rest > 0`: a `Section` draws a hairline even for a child that renders nothing. */
export function MoreRow({ rest, onPress }: { rest: number; onPress: () => void }) {
  return rest > 0 ? <ListRow title={t('manage.frame.showMore', { count: Math.min(rest, LIST_STEP) })} subtitle={t('manage.frame.showMoreRest', { count: rest })} accessory="add" onPress={onPress} /> : null;
}

/** The venue pill of the admin lists and the place form. Tapping the picked venue again clears it (`undefined`). */
export function VenueFilter({
  organizers,
  value,
  active = !!value,
  onChange,
}: {
  organizers: readonly { _id: Id<'organizers'>; name: string }[] | undefined;
  value: Id<'organizers'> | undefined;
  active?: boolean;
  onChange: (value: Id<'organizers'> | undefined) => void;
}) {
  return (
    <MenuPill
      label={organizers?.find((o) => o._id === value)?.name ?? t('manage.admin.filter.venue')}
      active={active}
      sections={[{ options: (organizers ?? []).map((o) => ({ value: o._id, label: o.name })) }]}
      selected={value ? [value] : []}
      onSelect={(next) => onChange(next === value ? undefined : (next as Id<'organizers'>))}
    />
  );
}
