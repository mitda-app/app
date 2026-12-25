import { Stack, useLocalSearchParams, useNavigation, usePathname, useRoute, useRouter, type Href } from 'expo-router';
import { Children, createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ComponentRef, type ComponentType, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Id } from '@convex/_generated/dataModel';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { leaving, ListRow, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { MenuPill } from '@/components/menu-pill';
import { pageBottom, pageContent } from '@/components/page';
import { Swap } from '@/components/motion';
import { ScreenTitle } from '@/components/screen-title';
import { StatusLine } from '@/components/status-line';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, control, manageLayout, MaxContentWidth, MaxWideWidth, noBarTitle, tabBarInset, radius, space, stagger, type, useStackScreenOptions, type icons, type Light } from '@/constants/theme';
import { t } from '@/i18n';

import { InPane, useWide as useWidePage, type PaneFrame } from '../page';
import { ThingHead, type Note } from '../tile';
import { AdminBar } from './search/bar';
import { PAGES, pageAt, type PageKey } from './pages';
import { Connected, useNameOf, parseTrail, thingKey, type RelKind, type Thing } from './thing';

// The row kit lives with the rest of the dashboard's page kit.
export type { Note } from '../tile';
export { ListSkeleton, Thumb } from '../page';
export { ThumbIcon } from './thumb';

/**
 * The phone's five tabs (docs/tech/ADMIN.md "Rework v5"). `tab`: its route group under app/manage/admin, `root`: the name
 * of the group's first screen in its stack, `path`: its address. Every page has its place in ./pages.ts; one that is no
 * tab lives in Mehr's stack.
 */
export const DESTINATIONS = [
  { key: 'today', tab: '(today)', root: 'index', path: '/manage/admin', icon: 'home' },
  { key: 'inbox', tab: '(inbox)', root: 'inbox', path: '/manage/admin/inbox', icon: 'inbox' },
  { key: 'program', tab: '(program)', root: 'program', path: '/manage/admin/program', icon: 'calendar' },
  { key: 'organizers', tab: '(venues)', root: 'organizers', path: '/manage/admin/organizers', icon: 'store' },
  { key: 'more', tab: '(more)', root: 'more', path: '/manage/admin/more', icon: 'more' },
] as const satisfies readonly { key: string; tab: string; root: string; path: string; icon: keyof typeof icons }[];

const HOME: Partial<Record<PageKey, (typeof DESTINATIONS)[number]['key']>> = { today: 'today', inbox: 'inbox', talk: 'inbox', program: 'program', organizers: 'organizers' };
/** The tab whose stack a page lives in. */
export const tabOf = (page: PageKey) => HOME[page] ?? 'more';
export type SectionKey = PageKey | 'more';

const ROOTS: ReadonlySet<string> = new Set(DESTINATIONS.map((d) => d.root));
/** The first screen of every page (`flags`, `ai/index`). */
const MAIN: ReadonlySet<string> = new Set(PAGES.map((p) => p.path.replace('/manage/admin/', '')));
export const EXIT = '/manage' as Href;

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

/** Nothing picked any more: out of the list's address (`?id=`, the users' `?user=`), or back from an address that is the pick. */
function useClearPick() {
  const router = useRouter();
  const pinned = useRoute().name.endsWith('[id]');
  const here = pageAt(usePathname());
  return () => (pinned ? router.replace(PAGES.find((p) => p.key === here)!.path as Href) : router.setParams({ id: undefined, user: undefined, via: undefined } as object));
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
  const clear = useClearPick();
  // On `…/[id]` the address is the pick, so another one replaces it there too.
  const pick = (id: string | undefined) => (id ? router.setParams({ id, via: undefined } as object) : clear());
  return {
    wide,
    selected: wide ? (params.id ?? initial) : undefined,
    // A form beside the list may hold unsaved changes: another row asks first.
    open: (id: string) => (wide ? leaving(() => pick(id)) : router.push(path(id) as Href)),
    /** After a create: show the new entry in place of the form. */
    swap: (id: string) => (wide ? pick(id) : router.replace(path(id) as Href)),
    /** After a save or delete: the desk keeps or clears the pane, the phone goes back to the list. */
    done: (clear?: boolean) => (wide ? clear && pick(undefined) : router.back()),
  };
}

// A column of the desk: the page's padding, section gap and room at the end, without its width cap.
const column = { padding: pageContent.padding, paddingBottom: pageBottom, gap: pageContent.gap } as const;
const divider = { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator } as const;

/** The Heute, Zahlen … of the desk: the title's line is always there, so nothing under it stands higher or lower on another page. */
const EMPTY_LINE = '\u00A0';
const LineContext = createContext<((line: string) => void) | null>(null);
/** A list says how many it holds and how many need somebody: the page's line, unless the page has its own. */
export function useLine(line: string) {
  const say = useContext(LineContext);
  useLayoutEffect(() => say?.(line), [say, line]);
}

/** The page's line from where it is known, for a page without a list. */
export const PageLine = ({ text }: { text: string }) => (useLine(text), null);

/** A thing is open beside the list: its table shows name, state and badge (./list.tsx); too narrow for one, rows. */
const Beside = createContext<false | 'table' | 'narrow'>(false);
export const useBeside = () => useContext(Beside);

/** What renders any thing by its kind (./things.tsx), handed in from the layout: the pages' panels import this file. */
export type AnyThing = (props: { kind: RelKind; id: string; swap: (id: string) => void; done: (clear?: boolean) => void }) => ReactNode;
export const ThingHost = createContext<AnyThing | null>(null);

/**
 * Frame of every admin screen, inside the stack of its tab (docs/tech/ADMIN.md "Rework v6": every page has one shape).
 * Phone: one scrolling column under the native bar, whose buttons search everything (`/manage/admin/search`) and, at a
 * tab's first screen, lead out of the admin area.
 * Desk (wide web, beside `AdminSide`): title, line, "Neu", then the page; an opened thing (`detail`) in the panel at the
 * right, always as wide, with the way it was reached on top. The list keeps its place and its columns.
 * `section`: the page this is, which says the tab it lives in (none: the search page).
 * `line`: what is going on, in place of what the list says by itself (`useLine`). Its room is always there.
 * `add`: "Neu", the one blue button: in the bar on a phone, by the title at the desk. `accessory`: another control there.
 * `thing`: what `detail` shows, or (`opened`) what this pushed page is: its relations and its history follow it.
 */
export function AdminScreen({
  title,
  section,
  line,
  accessory: own,
  add,
  detail,
  thing,
  opened,
  progress,
  over,
  fill,
  children,
}: {
  title: string;
  section?: SectionKey;
  line?: string;
  accessory?: ReactNode;
  add?: { label: string; onPress: () => void };
  detail?: ReactNode;
  thing?: Thing;
  opened?: boolean;
  /** How far one is with the entries of the list, in the panel's top line (a phone: over the thing). */
  progress?: ReactNode;
  /** Covers the opened thing for a moment (the Eingang's word after a decision). */
  over?: ReactNode;
  /** The content fills the screen and scrolls by itself (a conversation with its pinned bar): no page scroll, no title in the content. */
  fill?: boolean;
  children: ReactNode;
}) {
  const wide = useWide();
  // What the page pins under its column (`Dock`), and what stands at the very end of a pushed thing.
  const [dock, setDock] = useState<ReactNode>(null);
  const [listLine, setLine] = useState('');
  const router = useRouter();
  const route = useRoute();
  const navigation = useNavigation();
  const { via } = useLocalSearchParams<{ via?: string }>();
  const trail = wide ? parseTrail(via) : [];
  const home = DESTINATIONS.find((d) => d.key === (section && section !== 'more' ? tabOf(section) : 'more'))!;
  const beside = wide && (!!detail || trail.length > 0);
  // What the open thing leaves the list. A small window has room for one of them: the thing, its × leads back.
  const room = useWindowDimensions().width - manageLayout.nav - manageLayout.pane;
  const only = beside && room < manageLayout.list;
  const root = ROOTS.has(route.name);
  // Reached from another tab or by a link: nothing below it in this tab's stack, so the bar would have no way back.
  const orphan = !root && navigation.getState()?.routes[0]?.key === route.key;
  const up = () => router.replace(home.path as Href);
  const leading = root
    ? { label: t('manage.frame.exit'), onPress: () => router.dismissTo(EXIT) }
    : orphan
      ? { label: t(`manage.frame.nav.${home.key}`), onPress: up }
      : undefined;
  // A page of the sidebar has no way back: the sidebar is. Only what is opened from one has.
  const main = (!!section && detail !== undefined) || MAIN.has(route.name.replace(/\/index$/, ''));
  // The desk has no bar: its "Neu" sits by the title, the same word on every page; what it makes is said to a screen reader.
  const accessory = add && wide ? <Button icon="add" label={t('manage.frame.new')} accessibilityLabel={add.label} onPress={add.onPress} /> : own;
  const inContent = root || wide;
  const said = line ?? listLine;
  const status = (
    <Swap id={said}>
      <ThemedText tone="secondaryLabel">{said || EMPTY_LINE}</ThemedText>
    </Swap>
  );
  const body = (
    <LineContext value={setLine}>
      {inContent ? (
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: control.lg }}>
            {/* The way back is part of the title's line, so it never pushes the page down. */}
            {wide && !root && !main ? <IconButton icon="back" variant="plain" label={t('common.goBack')} onPress={() => (router.canGoBack() ? router.back() : up())} /> : null}
            <View style={{ flex: 1 }}>
              <ScreenTitle accessory={accessory}>{root || main ? sentence(title) : title}</ScreenTitle>
            </View>
          </View>
          {root || main ? status : line ? status : null}
        </View>
      ) : (said && !opened) || accessory ? (
        // Pushed on a phone: the bar has the title, the line leads the content, the page's own control at its end.
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1 }}>{status}</View>
          {accessory}
        </View>
      ) : null}
      {children}
    </LineContext>
  );
  return (
    <ThemedView style={{ flex: 1 }}>
      {/* `title` still names the browser tab and the back entry. */}
      <Stack.Screen options={{ title, headerTitle: root ? noBarTitle : title }} />
      {wide ? null : <AdminBar search={section !== undefined} leading={leading} add={add} />}
      {fill ? (
        <View style={{ flex: 1, width: '100%', maxWidth: MaxWideWidth, alignSelf: 'center' }}>{children}</View>
      ) : wide ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ flex: 1, minWidth: 0, display: only ? 'none' : 'flex' }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={opened ? [column, { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }] : column}>
              <Beside value={beside && (room < manageLayout.list * 1.4 ? 'narrow' : 'table')}>
                <DockContext value={setDock}>{opened ? <Opened thing={thing}>{body}</Opened> : body}</DockContext>
              </Beside>
            </ScrollView>
            <Pinned>{dock}</Pinned>
          </View>
          {beside ? <Panel title={title} detail={detail} thing={thing} trail={trail} only={only} progress={progress} over={over} /> : null}
        </View>
      ) : (
        <>
          <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={pageContent}>
            {progress}
            <DockContext value={setDock}>{opened ? <Opened thing={thing}>{body}</Opened> : body}</DockContext>
          </ScrollView>
          <Pinned phone>{dock}</Pinned>
          {over}
        </>
      )}
    </ThemedView>
  );
}

/** An opened thing: itself, then what it hangs together with, its history, and what removes it. */
function Opened({ thing, children }: { thing?: Thing; children: ReactNode }) {
  const [tail, setTail] = useState<Record<string, ReactNode>>({});
  const [frame] = useState<PaneFrame>(() => ({ tail: (key, node) => setTail((x) => ({ ...x, [key]: node })) }));
  return (
    <InPane value={frame}>
      {children}
      {thing && thing.id !== 'new' ? <Connected key={thingKey(thing)} thing={thing} /> : null}
      {Object.entries(tail).map(([key, node]) => (
        <Fragment key={key}>{node}</Fragment>
      ))}
    </InPane>
  );
}

/**
 * The panel of the desk: the way here (the page, then what was clicked through), the opened thing, its actions pinned.
 * A relation opens in this same panel (`via` in the address), so a reload and a sent link keep it; the arrow on top goes back.
 */
function Panel({ title, detail, thing, trail, only, progress, over }: { progress?: ReactNode; over?: ReactNode; title: string; detail?: ReactNode; thing?: Thing; trail: Thing[]; only: boolean }) {
  const router = useRouter();
  const show = useContext(ThingHost);
  const nameOf = useNameOf();
  const clear = useClearPick();
  const [dock, setDock] = useState<ReactNode>(null);
  // Leaving an address asks by itself (`useLeaveGuard`).
  const pinned = useRoute().name.endsWith('[id]');
  const top = trail.at(-1);
  const now = top ?? thing;
  const to = (steps: Thing[]) => leaving(() => router.setParams({ via: steps.map(thingKey).join(',') || undefined } as object));
  // The last two steps, the page's own thing first.
  const steps = [...(thing ? [{ name: nameOf(thing), go: () => to([]) }] : []), ...trail.map((x, i) => ({ name: nameOf(x), go: () => to(trail.slice(0, i + 1)) }))].slice(0, -1).slice(-2);
  const content = top ? show?.({ kind: top.kind, id: top.id, swap: (id) => to([...trail.slice(0, -1), { kind: top.kind, id }]), done: (gone) => gone && to(trail.slice(0, -1)) }) : detail;
  return (
    <View role="complementary" aria-label={title} style={only ? { flex: 1 } : [divider, { width: manageLayout.pane }]}>
      <View style={{ minHeight: control.lg, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingLeft: space.lg, paddingRight: space.sm }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs, overflow: 'hidden' }}>
          {steps.length === 0 && progress ? (
            progress
          ) : steps.length === 0 ? (
            <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
              {title}
            </ThemedText>
          ) : (
            <>
              <IconButton icon="back" variant="plain" size="sm" label={t('common.goBack')} onPress={steps.at(-1)!.go} />
              {steps.map((s, i) => (
                <Fragment key={i}>
                  {i ? <Icon name="chevron" size="inline" color={colors.tertiaryLabel} /> : null}
                  <Touchable accessibilityRole="link" onPress={s.go} style={{ minHeight: control.sm, justifyContent: 'center', flexShrink: 1 }}>
                    <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
                      {s.name}
                    </ThemedText>
                  </Touchable>
                </Fragment>
              ))}
            </>
          )}
        </View>
        <IconButton icon="close" variant="plain" label={t('common.close')} onPress={pinned && !top ? clear : () => leaving(clear)} />
      </View>
      {now?.kind === 'thread' ? (
        // A conversation scrolls by itself and pins its own bar (./talk.tsx).
        <View style={{ flex: 1 }}>{content}</View>
      ) : (
        <>
          <ScrollView key={now && thingKey(now)} keyboardShouldPersistTaps="handled" contentContainerStyle={[column, { paddingTop: space.xs }]}>
            <DockContext value={setDock}>
              <Opened thing={now}>{content}</Opened>
            </DockContext>
          </ScrollView>
          <InPane value={NO_TAIL}>
            <Pinned>{dock}</Pinned>
          </InPane>
        </>
      )}
      {over}
    </View>
  );
}
const NO_TAIL: PaneFrame = { tail: () => {} };

const DockContext = createContext<((node: ReactNode) => void) | null>(null);

/**
 * The pinned bar of a page or a pane (owner, 2026-12-15: the decision never scrolls away): what the thing is doing on
 * the left (`state`, or the action's `error`), its actions on the right, the one filled button (`main`) last. Render it anywhere
 * inside an `AdminScreen`; the frame shows it under the column it belongs to. Outside one it is a row in place.
 */
export function Dock({ state, error, main, children }: { state?: string; error?: string; /** The one filled button. */ main?: ReactNode; /** Quiet actions beside it. */ children?: ReactNode }) {
  const pin = useContext(DockContext);
  // The panel is as narrow as a phone: the same bar.
  const inPane = !!useContext(InPane);
  const wide = useWide() && !inPane;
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
function Pinned({ children, phone }: { children: ReactNode; phone?: boolean }) {
  if (!children) return null;
  return (
    <SafeAreaView edges={phone ? ['bottom'] : []} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, backgroundColor: colors.background, paddingBottom: phone && process.env.EXPO_OS === 'web' ? tabBarInset : 0 }}>
      <View style={{ paddingHorizontal: pageContent.padding, paddingVertical: space.md }}>{children}</View>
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

/** The head of an opened thing, in the panel and on its pushed page alike. `note`: what is going on with it, in a sentence. */
export function PaneHead({ badge, ...head }: { /** What it is, above its name. */ kind?: string; title: string; line?: string; badge?: BadgeSpec | null; leading?: ReactNode; menu?: ReactNode; note?: Note | null }) {
  return <ThingHead {...head} badge={badge ? <StateBadge badge={badge} /> : null} />;
}

const LIGHT: Partial<Record<BadgeSpec['tone'], Light>> = { live: 'ok', wait: 'wait', alert: 'act' };
/** The one badge of a list's row and of the thing it opens. */
export const StateBadge = ({ badge }: { badge: BadgeSpec }) => <Badge label={badge.label} muted={badge.tone === 'muted'} light={LIGHT[badge.tone]} family={badge.tone === 'ki' ? 'violet' : undefined} />;

/** A tab root's title is a sentence: "Eingang." */
const sentence = (title: string) => (/[.!?]$/.test(title) ? title : `${title}.`);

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
  kind,
  pane: Pane,
  list,
}: {
  selected?: string;
  path: (id: string) => string;
  section: SectionKey;
  /** What its things are, for their relations and history. */
  kind?: RelKind;
  title: string;
  pane: ComponentType<PaneProps>;
  list: ReactNode;
}) {
  const { wide, swap, done } = useSelection(selected, path);
  // A desk address (`?id=` on a tab's first screen) opened on a phone: the list, or there would be no way to it.
  const root = ROOTS.has(useRoute().name);
  if (!selected || wide || root) return list;
  return (
    <AdminScreen title={title} section={section} opened thing={kind && { kind, id: selected }}>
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
