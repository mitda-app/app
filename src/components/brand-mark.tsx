import { Image } from 'expo-image';

import { useColorScheme } from '@/hooks/use-color-scheme';

// Rendered from docs/design/logo/final by scripts/brand-assets.mjs. Never set the wordmark in live text (logo README).
const marks = {
  wordmark: { light: require('@/assets/images/brand/wordmark.png'), dark: require('@/assets/images/brand/wordmark-dark.png'), w: 89, h: 24 },
  symbol: { light: require('@/assets/images/brand/symbol.png'), dark: require('@/assets/images/brand/symbol-dark.png'), w: 96, h: 96 },
} as const;

/**
 * The mitda logo. `scheme` pins the variant on fixed brand surfaces (the flamingo poster is always light).
 * `size` is the rendered width in points; the symbol is decorative unless it's the only brand cue.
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
