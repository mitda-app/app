import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { colors, control, radius, space, type, useBrand } from '@/constants/theme';
import { t } from '@/i18n';

const os = process.env.EXPO_OS;

let wanted = false;
/** The desk rail's field leads to Suche: the real field takes the cursor once its tab is up. */
export const wantSearchFocus = () => {
  // Suche already open: its field is there and takes the cursor now. Otherwise when the tab comes up (below).
  const field = document.querySelector<HTMLElement>('[data-search-field]');
  field?.focus();
  wanted = document.activeElement !== field;
};

/**
 * The search tab's field on Android and web, pinned under the title (`TitledScreen`'s `below`): the M3 search bar (a
 * round container one tone up, the magnifier in front, a clear button only once there is text). iOS uses the system's
 * `Stack.SearchBar`. Web: a real `type="search"` input with a label and the keyboard's search key; its own clear
 * button replaces the browser's.
 */
export function SearchField({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  const brand = useBrand();
  const [focused, setFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useFocusEffect(
    useCallback(() => {
      if (wanted) input.current?.focus();
      wanted = false;
    }, []),
  );
  return (
    <View
      // Not on Android: its native views have no `search` role and log an error for it.
      {...(os !== 'android' && ({ role: 'search' } as object))}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: control.lg,
        paddingLeft: space.lg,
        paddingRight: value ? space.xs : space.lg,
        borderRadius: radius.full,
        backgroundColor: colors.surfaceRaised,
        // Web: the field's own outline is off (it would draw a square), so the round container shows the focus.
        borderWidth: 2,
        borderColor: focused && os === 'web' ? colors.secondaryLabel : 'transparent',
      }}>
      {os === 'web' ? <style>{'[data-search-field]::-webkit-search-cancel-button { display: none; }'}</style> : null}
      <Icon name="search" color={colors.secondaryLabel} />
      <TextInput
        ref={input}
        value={value}
        onChangeText={onChangeText}
        placeholder={t('search.placeholder')}
        placeholderTextColor={colors.secondaryLabel}
        aria-label={t('search.title')}
        keyboardType={os === 'web' ? 'web-search' : 'default'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        enterKeyHint="search"
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        {...(os === 'android' && { cursorColor: brand.accent, selectionHandleColor: brand.accent })}
        {...({ dataSet: { searchField: '' } } as object)}
        style={[
          type.body,
          { flex: 1, alignSelf: 'stretch', color: colors.label, paddingVertical: space.sm },
          os === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
      />
      {value ? <IconButton icon="close" label={t('search.clear')} variant="plain" onPress={() => onChangeText('')} /> : null}
    </View>
  );
}
