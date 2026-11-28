import { createContext, useContext } from 'react';
import { Text, type TextProps } from 'react-native';

import { colors, onPoster, onSoft, type, useBrand } from '@/constants/theme';

/**
 * Set around content on a fixed soft colour (a detail page's title block): its labels turn ink in light and dark.
 * `'poster'`: on a poster of the public site, whose colours follow the clock (`onPoster`).
 */
export const OnSoft = createContext<boolean | 'poster'>(false);

type Tone = 'label' | 'secondaryLabel' | 'tertiaryLabel' | 'destructive' | 'accent' | 'onAccent' | 'onAccentContainer' | 'dealText';

export type ThemedTextProps = TextProps & {
  variant?: keyof typeof type;
  tone?: Tone;
};

export function ThemedText({ style, variant = 'body', tone = 'label', ...rest }: ThemedTextProps) {
  const brand = useBrand();
  const soft = useContext(OnSoft);
  const color =
    soft && (tone === 'label' || tone === 'secondaryLabel') ? (soft === 'poster' ? onPoster : onSoft)[tone] : tone in brand ? brand[tone as keyof typeof brand] : colors[tone as keyof typeof colors];
  return (
    <Text
      // Huge hero text would push content off-screen at accessibility sizes (FOUNDATIONS: display exception).
      maxFontSizeMultiplier={variant === 'display' ? 1.6 : undefined}
      style={[type[variant], { color }, style]}
      {...rest}
    />
  );
}
