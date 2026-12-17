import { Image } from 'expo-image';
import { View, type ColorValue } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { avatar, colors, useBrand } from '@/constants/theme';
import { hashString } from '@/utils/hash';

/** Kitbitz "Pointed Happy Bush", every colour: each person gets one, picked from their name. */
export const pictures = [
  require('@/assets/images/avatars/bush-grass600.png'),
  require('@/assets/images/avatars/bush-green600.png'),
  require('@/assets/images/avatars/bush-lime600.png'),
  require('@/assets/images/avatars/bush-orange600.png'),
  require('@/assets/images/avatars/bush-yellow500.png'),
  require('@/assets/images/avatars/bush-yellow600.png'),
];

// shortcut: keyed on the display name (all callers have only names), so a rename or two same-named people share a bush; store a pick per user if that matters.
export const pictureIndexFor = (name: string) => hashString(name.trim()) % pictures.length;
export const pictureFor = (name: string) => pictures[pictureIndexFor(name)];

/**
 * Overlapping bush pictures: the one motif for people (crew, rounds, friend signals; docs/tech/SOCIAL.md).
 * Decorative: the text next to it names the people. More than `max` names end in "+n".
 * @use A group of people beside text that names them: crew members, who is in a round, who voted for an option.
 * @not The friend-signal sentence (`CrewSignal`, which brings its stack). People shown without any text: screen readers skip the stack. Initials or photos in bubbles built in a screen: extend this instead.
 * @limit Always next to text that names or counts the people in words. The picture is picked from the display name, so two people of one name share it.
 * `on`: the bubble's fill and ring on a surface that does not follow light and dark (a site poster).
 */
export function AvatarStack({ names, size = 'md', max = 4, on }: { names: string[]; size?: keyof typeof avatar.size; max?: number; on?: { fill: ColorValue; ring: ColorValue } }) {
  const brand = useBrand();
  const d = avatar.size[size];
  const shown = names.length > max ? names.slice(0, max - 1) : names;
  const rest = names.length - shown.length;
  // Keyed by name, so the bubble of whoever leaves is the one that fades (two of the same name: the second gets its index).
  const bubbles = [
    ...shown.map((n, i) => ({ key: shown.indexOf(n) === i ? n : `${n}#${i}`, picture: pictureFor(n), label: '' })),
    ...(rest > 0 ? [{ key: '+', picture: null, label: `+${rest}` }] : []),
  ];
  return (
    // Someone joins or leaves while it is showing: their bubble fades in or out. Nothing on the first frame.
    <LayoutAnimationConfig skipEntering>
      {bubbles.length === 0 ? null : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row' }}>
          {bubbles.map(({ key, picture, label }, i) => (
            // The bubble stays a plain View: a border in a platform colour on an animated view came out black on iOS (form.tsx).
            <Appear key={key} style={{ marginLeft: i === 0 ? 0 : -d * avatar.overlap }}>
              <View
                style={{
                  width: d,
                  height: d,
                  borderRadius: d / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on?.fill ?? brand.accentContainer,
                  // The ring separates neighbours on any surface.
                  borderWidth: avatar.ring,
                  borderColor: on?.ring ?? colors.surface,
                  overflow: 'hidden',
                }}>
                {picture ? (
                  <Image source={picture} style={{ width: '80%', height: '80%' }} contentFit="contain" />
                ) : (
                  <ThemedText variant={size === 'sm' ? 'captionStrong' : 'label'} maxFontSizeMultiplier={1.2} tone="onAccentContainer">
                    {label}
                  </ThemedText>
                )}
              </View>
            </Appear>
          ))}
        </View>
      )}
    </LayoutAnimationConfig>
  );
}
