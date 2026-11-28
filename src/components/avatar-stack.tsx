import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { Appear } from '@/components/motion';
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
  return (
    // Someone joins or leaves while it is showing: their bubble fades in or out. Nothing on the first frame.
    <LayoutAnimationConfig skipEntering>
      {bubbles.length === 0 ? null : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row' }}>
          {bubbles.map((label, i) => (
            // The bubble stays a plain View: a border in a platform colour on an animated view came out black on iOS (form.tsx).
            <Appear key={i} style={{ marginLeft: i === 0 ? 0 : -d * avatar.overlap }}>
              <View
                style={{
                  width: d,
                  height: d,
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
            </Appear>
          ))}
        </View>
      )}
    </LayoutAnimationConfig>
  );
}
