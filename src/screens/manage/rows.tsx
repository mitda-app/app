// The long lists and the search field of both dashboards, the Place's and the admin's.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { TextInput, View } from 'react-native';

import { ListRow } from '@/components/form';
import { Icon } from '@/components/icon';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { colors, control, radius, space, stagger, type } from '@/constants/theme';
import { t } from '@/i18n';

import { useWide } from './page';

/**
 * A row of a long list: only the first `stagger.max` arrive (`StaggerIn`); the rest are just there, without a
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
        autoFocus={autoFocus ?? (process.env.EXPO_OS === 'web' && wide)}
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
