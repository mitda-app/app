import type { FunctionReturnType } from 'convex/server';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import type { api } from '@convex/_generated/api';
import { cardSurface } from '@/components/card';
import { Media } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { planCard, railCard, space } from '@/constants/theme';
import { formatDay, formatTime } from '@/utils/format';

export type SavedEvening = FunctionReturnType<typeof api.evenings.mine>[number];

/** A saved evening on the "Eure Abende" rail: the first stop's picture, its stops in order, when it starts. Opens /a/<token>. */
export function EveningCard({ evening }: { evening: SavedEvening }) {
  const router = useRouter();
  return (
    <Touchable
      accessibilityRole="link"
      onPress={() =>
        router.push({
          pathname: '/a/[token]',
          params: { token: evening.token },
        })
      }
      style={{ ...cardSurface, width: railCard }}>
      {/* shortcut: `mine` doesn't say what the first stop is, so a missing picture draws the place art; add its kind to `mine` if events look wrong. */}
      <Media image={evening.noImage ? null : evening.image} credit={evening.credit} crop={evening.crop} kind="place" seed={evening.token} categories={[]} aspect={planCard.poster} />
      <View style={{ padding: space.md, gap: space.xxs }}>
        <ThemedText variant="headline" numberOfLines={2}>
          {evening.titles.join(' → ')}
        </ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
          {`${formatDay(evening.at)} ${formatTime(evening.at)}`}
        </ThemedText>
      </View>
    </Touchable>
  );
}
