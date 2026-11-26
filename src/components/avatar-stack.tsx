import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { avatar, colors, useBrand } from '@/constants/theme';

/**
 * Overlapping initials: the one motif for people (crew, rounds, friend signals; docs/tech/SOCIAL.md).
 * Decorative: the text next to it names the people. More than `max` names end in "+n".
 */
export function AvatarStack({ names, size = 'md', max = 4 }: { names: string[]; size?: keyof typeof avatar.size; max?: number }) {
  const brand = useBrand();
  const d = avatar.size[size];
  const shown = names.length > max ? names.slice(0, max - 1) : names;
  const rest = names.length - shown.length;
  const bubbles = [...shown.map((n) => n.trim().charAt(0).toUpperCase()), ...(rest > 0 ? [`+${rest}`] : [])];
  if (bubbles.length === 0) return null;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row' }}>
      {bubbles.map((label, i) => (
        <View
          key={i}
          style={{
            width: d,
            height: d,
            marginLeft: i === 0 ? 0 : -d * avatar.overlap,
            borderRadius: d / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: brand.accentContainer,
            // The ring separates neighbours on any surface.
            borderWidth: avatar.ring,
            borderColor: colors.surface,
          }}>
          <ThemedText variant={size === 'sm' ? 'captionStrong' : 'label'} maxFontSizeMultiplier={1.2} style={{ color: brand.onAccentContainer }}>
            {label}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}
