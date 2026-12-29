import { createContext, useContext } from 'react';
import { Text, type TextProps } from 'react-native';

import { brandSurface, colors, onPoster, onSoft, type, useBrand } from '@/constants/theme';

/**
 * Set around content on a fixed soft colour (a detail page's title block): its labels turn ink in light and dark.
 * `'poster'`: on a poster of the public site, whose colours follow the clock (`onPoster`).
 */
export const OnSoft = createContext<boolean | 'poster' | 'ink'>(false);
// `'ink'`: on the ink base of a full-screen poster (`PosterBase`).
const onInk = { label: brandSurface.onInk, secondaryLabel: brandSurface.onInkMuted } as const;

/** Text for reading is this much larger inside (Mein Place's "Größere Schrift"), on top of the system's own text size. Headlines are large already: grown, a long German word would break in the middle. */
export const TextScale = createContext(1);

type Tone = 'label' | 'secondaryLabel' | 'tertiaryLabel' | 'destructive' | 'accent' | 'onAccent' | 'onAccentContainer' | 'dealText';

export type ThemedTextProps = TextProps & {
  variant?: keyof typeof type;
  tone?: Tone;
};

/**
 * The one way to put text on screen: a `variant` from the type scale in a semantic `tone`.
 * @use Every piece of text: titles, body, captions, labels. Pick `variant` from the type scale and `tone` by the text's role.
 * @not React Native's `Text` with its own size or colour. A tone that is not allowed on the surface under the text: the allow-list is `pairings` in `src/constants/palette.ts`. A page's display title (`PageTitle`), a label above a group
 *   (`SectionHeader`), an error line (`StatusLine`).
 * @limit On a fixed soft colour wrap the block in `<OnSoft.Provider value>`: `label` and `secondaryLabel` turn ink in light and dark. Text always scales, never `allowFontScaling={false}`; only `display` is capped (1.6).
 */
export function ThemedText({ style, variant = 'body', tone = 'label', ...rest }: ThemedTextProps) {
  const brand = useBrand();
  const soft = useContext(OnSoft);
  const scale = useContext(TextScale);
  const { fontSize, lineHeight } = type[variant];
  const color =
    soft && (tone === 'label' || tone === 'secondaryLabel') ? (soft === 'poster' ? onPoster : soft === 'ink' ? onInk : onSoft)[tone] : tone in brand ? brand[tone as keyof typeof brand] : colors[tone as keyof typeof colors];
  return (
    <Text
      // Huge hero text would push content off-screen at accessibility sizes (FOUNDATIONS: display exception).
      maxFontSizeMultiplier={variant === 'display' ? 1.6 : undefined}
      style={[type[variant], scale === 1 || fontSize > type.title.fontSize ? null : { fontSize: fontSize * scale, lineHeight: lineHeight * scale }, { color }, style]}
      {...rest}
    />
  );
}
