import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';

/**
 * One point of a bulleted list in running text. The list around it is a `View` with `role="list"` and `gap: space.sm`.
 *
 * @use Several separate points in a text: the legal pages, the changes of a version on `/changelog`.
 * @not Rows with an action or a fact (`Section` + `ListRow`). A single paragraph (`ThemedText`).
 */
export function Bullet({ children }: { children: ReactNode }) {
  return (
    <View role="listitem" style={{ flexDirection: 'row', gap: space.sm }}>
      <ThemedText aria-hidden accessibilityElementsHidden importantForAccessibility="no">
        •
      </ThemedText>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
