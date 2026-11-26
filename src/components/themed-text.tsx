import { Text, type TextProps } from 'react-native';

import { colors, type, useBrand } from '@/constants/theme';

type Tone = 'label' | 'secondaryLabel' | 'tertiaryLabel' | 'destructive' | 'accent' | 'onAccent' | 'onAccentContainer' | 'dealText';

export type ThemedTextProps = TextProps & {
  variant?: keyof typeof type;
  tone?: Tone;
};

export function ThemedText({ style, variant = 'body', tone = 'label', ...rest }: ThemedTextProps) {
  const brand = useBrand();
  const color = tone in brand ? brand[tone as keyof typeof brand] : colors[tone as keyof typeof colors];
  return (
    <Text
      // Huge hero text would push content off-screen at accessibility sizes (FOUNDATIONS: display exception).
      maxFontSizeMultiplier={variant === 'display' ? 1.6 : undefined}
      style={[type[variant], { color }, style]}
      {...rest}
    />
  );
}
