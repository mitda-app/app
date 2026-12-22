import { useQuery } from 'convex/react';
import { Stack, useLocalSearchParams, useNavigation, useRoute, useRouter, type Href } from 'expo-router';
import { TabTrigger } from 'expo-router/ui';
import { Children, createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ComponentRef, type ComponentType, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { MIN } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { MenuPill } from '@/components/menu-pill';
import { pageBottom, pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { Swap } from '@/components/motion';
import { ScreenTitle } from '@/components/screen-title';
import { StatusLine } from '@/components/status-line';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { SideTab } from '@/components/web-tabs';
import { colors, control, manageLayout, MaxContentWidth, MaxWideWidth, noBarTitle, tabBarInset, radius, space, stagger, type, useStackScreenOptions, type icons } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { useWide as useWidePage } from '../page';
import { AdminBar } from './search/bar';
import { FrameSearch } from './search/frame';

// The row kit lives with the rest of the dashboard's page kit.
export { ListSkeleton, Thumb } from '../page';
export { ThumbIcon } from './thumb';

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
  legal: 'more',
  guides: 'more',
  links: 'more',
  replies: 'more',
  log: 'more',
  sources: 'more',
  ai: 'more',
  audience: 'more',
  outreach: 'more',
  campaigns: 'more',
  flags: 'more',
} as const satisfies Record<string, Destination['key']>;
export type SectionKey = keyof typeof HOME;

const ROOTS: ReadonlySet<string> = new Set(DESTINATIONS.map((d) => d.root));
const EXIT = '/manage' as Href;

/**
 * How many inbox entries wait (the digest's count; `inbox.list` is too heavy for a badge). The clock ticks and is
 * rounded to the minute, so every screen asking sends the same `now` and they share one subscription.
 */
export function useWaiting() {
  const now = queryClock(useNow(MIN), MIN);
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
// A column that has the room to itself: no line of a form or a row runs wider than a page does (owner, 2026-12-15).
const capped = { ...scroll, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' } as const;
const divider = { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator } as const;

/**
 * Frame of every admin screen, inside the stack of its tab. Phone: one scrolling column under the native bar, whose
 * buttons search everything (`/manage/admin/search`) and, at a tab's first screen, lead out of the admin area.
 * Desk (wide web, beside `AdminSide`): no bar; the screen and, when `detail` is passed (null = nothing picked yet),
 * the detail beside it, both at the list's width or wider. Programm keeps the room for its week; every other list is
 * the narrow column and the pick gets the room. The frame is centred, and a column alone is no wider than a page
 * (`broad`: a page of columns or figures takes all of it).
 * `section`: the page this is, which says the tab it lives in (none: the search page).
 * A tab's first screen shows its title in the display font, as a sentence, with `line` (what is going on) under it, and
 * so does a list with its pane at the desk; a pushed screen keeps the bar title, over the `line` (docs/design/README.md, 2026-12-07 decision 2, 2026-12-15 decision 1).
 * `accessory`: the screen's own control, next to the title in the content or as the first row.
 * `add`: a list's "Neu", the one blue button: in the bar on a phone, by the title at the desk.
 */
export function AdminScreen({
  title,
  section,
  line,
  accessory: own,
  add,
  detail,
  broad,
  fill,
  children,
}: {
  title: string;
  section?: SectionKey;
  line?: string;
  accessory?: ReactNode;
  add?: { label: string; onPress: () => void };
  detail?: ReactNode;
  broad?: boolean;
  /** The content fills the screen and scrolls by itself (a conversation with its pinned bar): no page scroll, no title in the content. */
  fill?: boolean;
  children: ReactNode;
}) {
  const wide = useWide();
  // What the page and the picked thing pin under their column (`Dock`).
  const [dock, setDock] = useState<ReactNode>(null);
  const [paneDock, setPaneDock] = useState<ReactNode>(null);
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
  // The desk has no bar: its "Neu" sits by the title. The page's one filled button.
  const accessory = add && wide ? <Button icon="add" label={add.label} onPress={add.onPress} /> : own;
  const inContent = root || wide;
  const status = line ? (
    <Swap id={line}>
      <ThemedText tone="secondaryLabel">{line}</ThemedText>
    </Swap>
  ) : null;
  const body = (
    <>
      {inContent ? (
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {/* The way back is part of the title's line, so it never pushes the page down. */}
            {wide && !root ? <IconButton icon="back" variant="plain" label={t('common.goBack')} onPress={() => (router.canGoBack() ? router.back() : up())} /> : null}
            <View style={{ flex: 1 }}>
              <ScreenTitle accessory={accessory}>{root || detail !== undefined ? sentence(title) : title}</ScreenTitle>
            </View>
          </View>
          {status}
        </View>
      ) : status || accessory ? (
        // Pushed on a phone: the bar has the title, the line leads the content, the page's own control at its end.
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {status ? <View style={{ flex: 1 }}>{status}</View> : null}
          {accessory}
        </View>
      ) : null}
      {children}
    </>
  );
  const side = home.key === 'program';
  return (
    <ThemedView style={{ flex: 1 }}>
      {/* `title` still names the browser tab and the back entry. */}
      <Stack.Screen options={{ title, headerTitle: root ? noBarTitle : title }} />
      {wide ? null : <AdminBar search={section !== undefined} leading={leading} add={add} />}
      {fill ? (
        <View style={{ flex: 1, width: '100%', maxWidth: MaxWideWidth, alignSelf: 'center' }}>{children}</View>
      ) : wide ? (
        <View style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: MaxWideWidth, alignSelf: 'center' }}>
          <View style={detail === undefined || side ? { flex: 1 } : { width: manageLayout.list }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={detail === undefined && !broad ? capped : scroll}>
              <DockContext value={setDock}>{body}</DockContext>
            </ScrollView>
            <Pinned capped={detail === undefined && !broad}>{dock}</Pinned>
          </View>
          {detail === undefined ? null : (
            <View style={side ? [divider, { width: manageLayout.list }] : [divider, { flex: 1 }]}>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={side ? scroll : capped}>
                <DockContext value={setPaneDock}>{detail ?? <Message icon="calm-blob" title={t('manage.admin.pickTitle')} body={t('manage.admin.pick')} />}</DockContext>
              </ScrollView>
              <Pinned capped={!side}>{detail ? paneDock : null}</Pinned>
            </View>
          )}
        </View>
      ) : (
        <>
          <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={pageContent}>
            <DockContext value={setDock}>{body}</DockContext>
          </ScrollView>
          <Pinned phone>{dock}</Pinned>
        </>
      )}
    </ThemedView>
  );
}

const DockContext = createContext<((node: ReactNode) => void) | null>(null);

/**
 * The pinned bar of a page or a pane (owner, 2026-12-15: the decision never scrolls away): what the thing is doing on
 * the left (`state`, or the action's `error`), its actions on the right, the one filled button (`main`) last. Render it anywhere
 * inside an `AdminScreen`; the frame shows it under the column it belongs to. Outside one it is a row in place.
 */
export function Dock({ state, error, main, children }: { state?: string; error?: string; /** The one filled button. */ main?: ReactNode; /** Quiet actions beside it. */ children?: ReactNode }) {
  const pin = useContext(DockContext);
  const wide = useWide();
  const quiet = Children.toArray(children);
  const bar = wide ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <StatusLine text={error ?? state} error={!!error} />
      </View>
      {quiet}
      {main}
    </View>
  ) : (
    // A phone: the filled button is as wide as it can be, under the thumb. Two quiet ones get a row of their own
    // above it, side by side, so the bar is never three buttons under each other.
    <View style={{ gap: space.sm }}>
      <StatusLine text={error ?? state} error={!!error} />
      {quiet.length > 1 ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {quiet.map((q, i) => (
            <View key={i} style={{ flex: 1 }}>
              {q}
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {quiet.length === 1 ? quiet : null}
        {main ? <View style={{ flex: 1 }}>{main}</View> : null}
      </View>
    </View>
  );
  // Every render hands the frame the bar as it is now (a busy button, an error), as `RouteSheet` does with its sheet.
  useLayoutEffect(() => pin?.(bar));
  // A layout effect too: it clears before the next thing's bar is set, where a late clean-up would take that one away.
  useLayoutEffect(() => () => pin?.(null), [pin]);
  return pin ? null : bar;
}

/** Where a `Dock` lands: under its column, above the tab bar and the home indicator on a phone. */
function Pinned({ children, capped: narrow, phone }: { children: ReactNode; capped?: boolean; phone?: boolean }) {
  if (!children) return null;
  return (
    <SafeAreaView edges={phone ? ['bottom'] : []} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, backgroundColor: colors.background, paddingBottom: phone && process.env.EXPO_OS === 'web' ? tabBarInset : 0 }}>
      <View style={[{ paddingHorizontal: pageContent.padding, paddingVertical: space.md, width: '100%' }, narrow ? { maxWidth: MaxContentWidth, alignSelf: 'center' } : null]}>{children}</View>
    </SafeAreaView>
  );
}

/**
 * The one save of an admin form, in the pinned bar (`Dock`): `note` or the error on its left, `children` (a quiet
 * second action) before the filled button. Same props as the dashboard's `Submit`.
 */
export function Submit({ error, note, busyLabel, children, ...button }: ComponentProps<typeof Button> & { error?: string; note?: string; busyLabel?: string; children?: ReactNode }) {
  return (
    <Dock state={note} error={error} main={<Button {...button} label={button.busy ? (busyLabel ?? t('manage.shell.saving')) : button.label} />}>
      {children}
    </Dock>
  );
}

/**
 * The head of an opened thing, in a pane and on its pushed page alike: its name, one line about it, its state.
 * The bar (phone) names the kind; this names the thing.
 */
export function PaneHead({ title, line, badge, leading }: { title: string; line?: string; badge?: BadgeSpec; leading?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      {leading}
      <View style={{ flex: 1, gap: space.xxs }}>
        <SectionHeader title={title} level="editorial" />
        {line ? (
          <Swap id={line}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {line}
            </ThemedText>
          </Swap>
        ) : null}
      </View>
      {badge ? <Badge label={badge.label} muted={badge.tone === 'muted'} family={badge.tone === 'live' ? 'green' : badge.tone === 'wait' ? 'yellow' : badge.tone === 'alert' ? 'orange' : undefined} /> : null}
    </View>
  );
}

/** A tab root's title is a sentence: "Eingang." */
const sentence = (title: string) => (/[.!?]$/.test(title) ? title : `${title}.`);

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
              <SideTab icon={d.icon} label={t(`manage.frame.nav.${d.key}`)} count={d.key === 'inbox' ? waiting : 0} countLabel={t('manage.frame.waiting', { count: waiting })} />
            </TabTrigger>
          </Fragment>
        ))}
      </View>
    </View>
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
