import { useQuery } from 'convex/react';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ComponentType, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { MIN } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { BrandMark } from '@/components/brand-mark';
import { SectionHeader } from '@/components/card';
import { ListRow, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { MenuPill } from '@/components/menu-pill';
import { pageBottom, pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { ScreenTitle } from '@/components/screen-title';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, control, manageLayout, MaxWideWidth, radius, space, stagger, type, type icons } from '@/constants/theme';
import { t } from '@/i18n';

import { Actions, countText, useWide as useWidePage } from '../page';
import { AdminBar } from './search/bar';
import { FrameSearch } from './search/frame';

// The row kit lives with the rest of the dashboard's page kit.
export { ListSkeleton, Submit, Thumb, ThumbIcon } from '../page';

export const SECTIONS = [
  // docs/tech/ADMIN.md "Shape": what needs a decision; who we guide; what is listed; how it goes. The inbox heads the
  // nav without a group header (it is the landing page); `group` names the quiet header over the others.
  { key: 'inbox', path: '/manage/admin', icon: 'inbox', group: undefined },
  { key: 'organizers', path: '/manage/admin/organizers', icon: 'store', group: 'guide' },
  { key: 'users', path: '/manage/admin/users', icon: 'person', group: 'guide' },
  { key: 'content', path: '/manage/admin/content', icon: 'calendar', group: 'care' },
  { key: 'finds', path: '/manage/admin/finds', icon: 'search', group: 'care' },
  { key: 'drop', path: '/manage/admin/drop', icon: 'drop', group: 'care' },
  { key: 'links', path: '/manage/admin/links', icon: 'link', group: 'care' },
  { key: 'numbers', path: '/manage/admin/numbers', icon: 'chart', group: 'review' },
  { key: 'log', path: '/manage/admin/log', icon: 'history', group: 'review' },
] as const satisfies readonly { key: string; path: string; icon: keyof typeof icons; group: 'guide' | 'care' | 'review' | undefined }[];
export type SectionKey = (typeof SECTIONS)[number]['key'];

/**
 * How many inbox entries wait (the digest's count; `inbox.list` is too heavy for a badge). The clock goes by the
 * minute, so the screens opened in the same minute share one subscription.
 */
export function useWaiting() {
  const [now] = useState(() => Math.floor(Date.now() / MIN) * MIN);
  return useQuery(api.digest.today, { now })?.total ?? 0;
}

/** List + detail side by side. shortcut: web only (a native header would need its own insets per column); add iPad when admins ask for it. */
export function useWide() {
  const wide = useWidePage();
  return process.env.EXPO_OS === 'web' && wide;
}

/**
 * Selection of a list screen. Wide: the id lives in state and the detail sits beside the list.
 * Phone: the same detail is a stack push to `path(id)`.
 * shortcut: on wide the URL doesn't follow the selection; switch to `router.setParams` when admins want to share detail links.
 */
export function useSelection(initial: string | undefined, path: (id: string) => string) {
  const wide = useWide();
  const router = useRouter();
  const [selected, setSelected] = useState(initial);
  return {
    wide,
    selected: wide ? selected : undefined,
    open: (id: string) => (wide ? setSelected(id) : router.push(path(id) as Href)),
    /** After a create: show the new entry in place of the form. */
    swap: (id: string) => (wide ? setSelected(id) : router.replace(path(id) as Href)),
    /** After a save or delete: wide keeps or clears the pane, the phone goes back to the list. */
    done: (clear?: boolean) => (wide ? clear && setSelected(undefined) : router.back()),
  };
}

// A column of the wide layout: the page's padding, section gap and room at the end, without its width cap.
const scroll = { padding: pageContent.padding, paddingBottom: pageBottom, gap: pageContent.gap } as const;

/**
 * Frame of every admin screen. Phone: one scrolling column under the native bar, whose buttons search everything
 * (`/manage/admin/search`) and switch sections. Wide web: the nav on the left (the brand, search everywhere, the
 * sections in groups), the screen in the middle and, when `detail` is passed (null = nothing picked yet), the detail on
 * the right. `section`: the one this screen belongs to (none: the search page).
 * `hero`: the inbox shows its title in the display font instead of the bar; every other screen keeps the bar title.
 * `accessory`: the screen's own control ("Neu"), next to the hero title or as the first row.
 */
export function AdminScreen({
  title,
  section,
  hero,
  accessory,
  detail,
  children,
}: {
  title: string;
  section?: SectionKey;
  hero?: boolean;
  accessory?: ReactNode;
  detail?: ReactNode;
  children: ReactNode;
}) {
  const wide = useWide();
  const body = (
    <>
      {hero ? <ScreenTitle accessory={accessory}>{title}</ScreenTitle> : accessory ? <Actions>{accessory}</Actions> : null}
      {children}
    </>
  );
  return (
    <ThemedView style={{ flex: 1 }}>
      {/* `title` still names the browser tab and the back entry. */}
      <Stack.Screen options={{ title, headerTitle: hero ? '' : title }} />
      {wide ? null : <AdminBar section={section} search={section !== undefined} />}
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: MaxWideWidth, alignSelf: 'center' }}>
          {/* Above the columns beside it: the search panel opens over them. */}
          <View style={{ width: manageLayout.nav, zIndex: 1, paddingTop: space.lg, gap: space.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg + space.md }}>
              <BrandMark kind="wordmark" />
              <ThemedText variant="caption" tone="secondaryLabel">
                {t('manage.admin.title')}
              </ThemedText>
            </View>
            <View style={{ paddingHorizontal: space.lg, zIndex: 1 }}>
              <FrameSearch />
            </View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
              <Nav section={section} />
            </ScrollView>
          </View>
          <ScrollView style={detail === undefined ? { flex: 1 } : { width: manageLayout.list, flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={scroll}>
            {body}
          </ScrollView>
          {detail === undefined ? null : (
            <ScrollView
              style={{ flex: 1, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator }}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={scroll}>
              {detail ?? <Message icon="edit" title={t('manage.admin.pickTitle')} body={t('manage.admin.pick')} />}
            </ScrollView>
          )}
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={pageContent}>
          {body}
        </ScrollView>
      )}
    </ThemedView>
  );
}

/** The sections of the wide nav: the inbox with what waits, then the groups, each under a quiet header. */
function Nav({ section }: { section?: SectionKey }) {
  const router = useRouter();
  const waiting = useWaiting();
  return (
    <View accessibilityRole="tablist" style={{ gap: space.xs }}>
      {SECTIONS.map((s, i) => {
        const selected = s.key === section;
        return (
          <View key={s.key} style={{ gap: space.xs }}>
            {s.group && s.group !== SECTIONS[i - 1]?.group ? (
              <ThemedText variant="caption" tone="secondaryLabel" accessibilityRole="header" style={{ paddingHorizontal: space.md, paddingTop: space.lg }}>
                {t(`manage.search.group.${s.group}`)}
              </ThemedText>
            ) : null}
            <Touchable
              row
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => router.navigate(s.path as Href)}
              style={{
                minHeight: control.md,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingHorizontal: space.md,
                borderRadius: radius.md,
                borderCurve: 'continuous',
                backgroundColor: selected ? colors.fill : 'transparent',
              }}>
              <Icon name={s.icon} color={selected ? colors.label : colors.secondaryLabel} />
              <ThemedText variant={selected ? 'label' : 'subhead'} tone={selected ? 'label' : 'secondaryLabel'} style={{ flex: 1 }}>
                {t(`manage.admin.nav.${s.key}`)}
              </ThemedText>
              {s.key === 'inbox' && waiting > 0 ? <Badge label={String(countText(waiting))} /> : null}
            </Touchable>
          </View>
        );
      })}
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
 * true means it was handled.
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
}: {
  label: string;
  onSearch: (text: string) => void;
  initial?: string;
  autoFocus?: boolean;
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
  onKey?: (key: string) => boolean;
  onFocus?: () => void;
  onBlur?: () => void;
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
        style={[type.body, { flex: 1, minHeight: control.md, color: colors.label }]}
      />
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
  if (!selected || wide) return list;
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
