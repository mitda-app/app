import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import type { BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Media, type Kind } from '@/components/media';
import { Message } from '@/components/screen-state';
import { ScreenTitle } from '@/components/screen-title';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, MaxContentWidth, MaxWideWidth, radius, space, touchTarget, type, WideBreakpoint, type icons } from '@/constants/theme';
import { t } from '@/i18n';

// Wide layout columns: section nav, list, the rest is the detail.
const NAV_WIDTH = 220;
const LIST_WIDTH = 420;
const THUMB = 56;

export const SECTIONS = [
  { key: 'overview', path: '/manage/admin', icon: 'chart' },
  { key: 'queue', path: '/manage/admin/queue', icon: 'inbox' },
  { key: 'content', path: '/manage/admin/content', icon: 'calendar' },
  { key: 'organizers', path: '/manage/admin/organizers', icon: 'store' },
  { key: 'users', path: '/manage/admin/users', icon: 'person' },
  { key: 'drop', path: '/manage/admin/drop', icon: 'drop' },
  { key: 'log', path: '/manage/admin/log', icon: 'history' },
] as const satisfies readonly { key: string; path: string; icon: keyof typeof icons }[];
export type SectionKey = (typeof SECTIONS)[number]['key'];

/** List + detail side by side. shortcut: web only (a native header would need its own insets per column); add iPad when admins ask for it. */
export function useWide() {
  const { width } = useWindowDimensions();
  return process.env.EXPO_OS === 'web' && width >= WideBreakpoint;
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

const scroll = { padding: space.lg, gap: space.xl } as const;

/**
 * Frame of every admin screen. Phone: one scrolling column under the native bar. Wide web: section nav on the left,
 * the screen in the middle and, when `detail` is passed (null = nothing picked yet), the detail on the right.
 * `hero` screens show their title in the display font instead of the bar.
 */
export function AdminScreen({
  title,
  section,
  hero = true,
  accessory,
  detail,
  children,
}: {
  title: string;
  section: SectionKey;
  hero?: boolean;
  accessory?: ReactNode;
  detail?: ReactNode;
  children: ReactNode;
}) {
  const wide = useWide();
  const router = useRouter();
  const body = (
    <>
      {hero ? <ScreenTitle accessory={accessory}>{title}</ScreenTitle> : accessory}
      {children}
    </>
  );
  return (
    <ThemedView style={{ flex: 1 }}>
      {/* `title` still names the browser tab and the back entry. */}
      <Stack.Screen options={{ title, headerTitle: hero ? '' : title }} />
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: MaxWideWidth, alignSelf: 'center' }}>
          <ScrollView style={{ width: NAV_WIDTH, flexGrow: 0 }} contentContainerStyle={{ padding: space.lg, gap: space.xs }}>
            <View accessibilityRole="tablist" style={{ gap: space.xs }}>
              {SECTIONS.map((s) => {
                const selected = s.key === section;
                return (
                  <Touchable
                    key={s.key}
                    row
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => router.navigate(s.path as Href)}
                    style={{
                      minHeight: touchTarget,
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
                  </Touchable>
                );
              })}
            </View>
          </ScrollView>
          <ScrollView style={detail === undefined ? { flex: 1 } : { width: LIST_WIDTH, flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={scroll}>
            {body}
          </ScrollView>
          {detail === undefined ? null : (
            <ScrollView
              style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: colors.separator }}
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
          contentContainerStyle={[scroll, { maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }]}>
          {body}
        </ScrollView>
      )}
    </ThemedView>
  );
}

/** Detail heading inside a pane or a pushed screen (the bar already carries the screen name). */
export function DetailTitle({ children }: { children: string }) {
  return (
    <ThemedText variant="displaySmall" accessibilityRole="header">
      {children}
    </ThemedText>
  );
}

/** Error line + the one submit button of a form that lives in a pane (FormScreen brings its own page, panes can't nest one). */
export function Submit({ label, onPress, busy, error }: { label: string; onPress: () => void; busy?: boolean; error?: string }) {
  return (
    <View style={{ gap: space.sm }}>
      {error ? (
        <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
      <View aria-busy={busy}>
        <Button label={busy ? t('manage.shell.saving') : label} onPress={() => (busy ? undefined : onPress())} />
      </View>
    </View>
  );
}

/**
 * Search input. Reports while typing (250 ms after the last key) and at once on Enter.
 * Focused on open where there is a keyboard anyway (wide web).
 */
export function SearchField({ label, onSearch }: { label: string; onSearch: (text: string) => void }) {
  const wide = useWide();
  const [text, setText] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => onSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text, onSearch]);
  return (
    <View
      style={{
        minHeight: touchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingHorizontal: space.md,
        borderRadius: radius.full,
        backgroundColor: colors.fill,
      }}>
      <Icon name="search" size="inline" color={colors.secondaryLabel} />
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => onSearch(text.trim())}
        placeholder={label}
        placeholderTextColor={colors.tertiaryLabel}
        aria-label={label}
        role="searchbox"
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={wide}
        clearButtonMode="while-editing"
        style={[type.body, { flex: 1, minHeight: touchTarget, color: colors.label }]}
      />
    </View>
  );
}

/** Square picture of a list row: the entry's photo or its brand art. */
export function Thumb({ image, kind, seed, categories = [] }: { image: string | null; kind: Kind; seed: string; categories?: readonly string[] }) {
  return (
    <View style={{ width: THUMB, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
      <Media image={image} kind={kind} seed={seed} categories={categories} aspect={1} />
    </View>
  );
}

/** Same footprint as `Thumb` for rows without a picture (deals, series, people). */
export function ThumbIcon({ icon }: { icon: keyof typeof icons }) {
  return (
    <View style={{ width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill }}>
      <Icon name={icon} size="button" color={colors.secondaryLabel} />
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
  const shown = badges.filter((b): b is BadgeSpec => !!b);
  const main = (
    <>
      {thumb}
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="headline">{title}</ThemedText>
        {subtitle ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {subtitle}
          </ThemedText>
        ) : null}
        {shown.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
            {shown.map((b) => (
              <Badge key={b.label} label={b.label} muted={b.tone === 'muted'} />
            ))}
          </View>
        ) : null}
      </View>
    </>
  );
  const mainStyle = { flex: 1, minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingVertical: space.md } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: space.lg, backgroundColor: selected ? colors.fill : 'transparent' }}>
      {onPress ? (
        <Touchable row accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress} style={mainStyle}>
          {main}
        </Touchable>
      ) : (
        <View style={mainStyle}>{main}</View>
      )}
      {trailing}
    </View>
  );
}

/** Loading state shaped like a search field over a list of `ItemRow`s. */
export function ListSkeleton({ rows = 6, search, thumb = true }: { rows?: number; search?: boolean; thumb?: boolean }) {
  return (
    <View style={{ gap: space.lg }}>
      {search ? <Skeleton height={touchTarget} /> : null}
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {thumb ? <Skeleton width={THUMB} height={THUMB} /> : null}
          <View style={{ flex: 1, gap: space.sm }}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="40%" height={14} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** What a detail (pane on wide, pushed screen on the phone) gets from `useSelection`. `id` may be `'new'`. */
export type PaneProps = { id: string; swap: (id: string) => void; done: (clear?: boolean) => void };
