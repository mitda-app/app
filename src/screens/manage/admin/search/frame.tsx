import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { fadeIn, fadeOut } from '@/components/motion';
import { colors, manageLayout, radius, shadow, space } from '@/constants/theme';
import { t } from '@/i18n';

import { SearchField } from '../panes';
import { hitPath, type Hit } from './hits';
import { SearchResults, useAdminSearch } from './results';

// A click on a result blurs the field first: the panel waits this long so the click still lands.
const BLUR_GRACE = 200;

/** Is the keyboard busy in a field of its own (then "/" is a character, not the shortcut; Ctrl K works anywhere)? */
const typing = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

/**
 * Search everywhere at the top of the desk's sidebar: Ctrl K (Cmd K) or "/" focuses it, Escape clears it (and leaves it when empty), the
 * results open in a panel under the field over the screen, arrow keys and Enter pick.
 */
export function FrameSearch() {
  const router = useRouter();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const box = useRef<ComponentRef<typeof View>>(null);
  const blur = useRef<ReturnType<typeof setTimeout>>(undefined);
  const window = useWindowDimensions();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [bottom, setBottom] = useState(0);
  const result = useAdminSearch(text);
  const [highlight, setHighlight] = useState(0);
  // New hits: the keys start again at the first one.
  const [seen, setSeen] = useState(result.flat);
  if (seen !== result.flat) {
    setSeen(result.flat);
    setHighlight(0);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const combo = (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k';
      if (!combo && (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || typing())) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      clearTimeout(blur.current);
    };
  }, []);

  const pick = (hit: Hit) => {
    setOpen(false);
    input.current?.blur();
    router.push(hitPath(hit) as Href);
  };
  const onKey = (key: string) => {
    const n = result.flat.length;
    if (key === 'ArrowDown' && n > 0) setHighlight((highlight + 1) % n);
    else if (key === 'ArrowUp' && n > 0) setHighlight((highlight - 1 + n) % n);
    else if (key === 'Enter' && result.state === 'hits') pick(result.flat[highlight]);
    else return false;
    return true;
  };

  return (
    <View ref={box} style={{ zIndex: 1 }} onLayout={() => box.current?.measureInWindow((_x, y, _w, h) => setBottom(y + h))}>
      <SearchField
        // The short word: the sidebar's field is narrow, and the shortcut sits in it too.
        label={t('manage.search.open')}
        hint={t('manage.frame.searchKey')}
        onSearch={setText}
        autoFocus={false}
        inputRef={input}
        onKey={onKey}
        onFocus={() => {
          clearTimeout(blur.current);
          setOpen(true);
        }}
        onBlur={() => {
          blur.current = setTimeout(() => setOpen(false), BLUR_GRACE);
        }}
      />
      {open ? (
        <Animated.View
          entering={fadeIn}
          exiting={fadeOut}
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            width: manageLayout.list,
            maxHeight: window.height - bottom - space.lg,
            marginTop: space.xs,
            borderRadius: radius.lg,
            borderCurve: 'continuous',
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: colors.separator,
            backgroundColor: colors.surfaceRaised,
            boxShadow: shadow.floating,
          }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.md, gap: space.md }}>
            <SearchResults result={result} highlight={highlight} keys onPick={pick} />
          </ScrollView>
        </Animated.View>
      ) : null}
    </View>
  );
}
