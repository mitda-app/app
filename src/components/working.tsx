import { ActivityIndicator, View } from 'react-native';

import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, space } from '@/constants/theme';

/**
 * Work the server is doing right now, as the platform's small spinner and its words: "Fotos von „Brauclub“ werden
 * analysiert …". The words glide when the step changes. The only spinner of the app (owner, 2026-12-18).
 * @use Inside a tile or row whose job runs in the background while you look, and that says which step it is on (a source being read on Quellen).
 * @not Loading what a screen shows (`Skeleton`). A button's own action (`busy` on `Button`). A whole screen. Wrap it in `Appear` where it comes and goes.
 */
export function Working({ label }: { label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <ActivityIndicator size="small" color={colors.secondaryLabel} />
      <Swap id={label} style={{ flex: 1 }}>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {label}
        </ThemedText>
      </Swap>
    </View>
  );
}
