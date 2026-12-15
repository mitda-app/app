import { Image } from 'expo-image';

import { useColorScheme } from '@/hooks/use-color-scheme';

// Rendered from docs/design/logo/final by scripts/brand-assets.mjs. Never set the wordmark in live text (logo README).
// The web gets the vector files themselves: it served the 1x PNG, blurry at every size on a sharp screen.
const web = process.env.EXPO_OS === 'web';
const marks = {
  wordmark: {
    light: web ? require('@/assets/images/brand/wordmark.svg') : require('@/assets/images/brand/wordmark.png'),
    dark: web ? require('@/assets/images/brand/wordmark-dark.svg') : require('@/assets/images/brand/wordmark-dark.png'),
    w: 89,
    h: (89 * 1033) / 3780, // the wordmark file's own shape, so `WavingWordmark`'s letters land on it
  },
  symbol: {
    light: web ? require('@/assets/images/brand/symbol.svg') : require('@/assets/images/brand/symbol.png'),
    dark: web ? require('@/assets/images/brand/symbol-dark.svg') : require('@/assets/images/brand/symbol-dark.png'),
    w: 96,
    h: 96,
  },
} as const;

/**
 * The mitda logo. `scheme` pins the variant on fixed brand surfaces (the flamingo poster is always light).
 * `size` is the rendered width in points; the symbol is decorative unless it's the only brand cue.
 * @use The logo as a picture on a brand surface: welcome, setup, the public site's nav, a poster, a full-screen message.
 * @not The name set in live text (`ThemedText`): the wordmark is never typed. An icon on a control (`Icon`). Decoration on ordinary content screens.
 * @limit Pass `scheme` on a surface that is the same in light and dark. The symbol has no screen-reader label.
 */
export function BrandMark({ kind, size, scheme }: { kind: keyof typeof marks; size?: number; scheme?: 'light' | 'dark' }) {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const m = marks[kind];
  const w = size ?? m.w;
  return (
    <Image
      source={m[scheme ?? system]}
      style={{ width: w, height: (w * m.h) / m.w }}
      contentFit="contain"
      accessibilityLabel={kind === 'wordmark' ? 'mitda' : undefined}
      accessible={kind === 'wordmark'}
    />
  );
}
