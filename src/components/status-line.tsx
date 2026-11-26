import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { duration, type } from '@/constants/theme';

/**
 * The one line that says how an action went: an error, or a quiet note ("Kopiert."). It always sits directly above the
 * action it belongs to (COMPONENTS.md "Feedback"). Fades in and out; read out by screen readers when it appears.
 * `reserve` keeps the line's height while it is empty, so a fit-to-content sheet doesn't jump.
 */
export function StatusLine({ text, error, align = 'left', reserve }: { text?: string; error?: boolean; align?: 'left' | 'center'; reserve?: boolean }) {
  if (!text && !reserve) return null;
  return (
    <View style={{ minHeight: reserve ? type.subhead.lineHeight : undefined }}>
      {text ? (
        <Animated.View key={text} entering={FadeIn.duration(duration.small)} exiting={FadeOut.duration(duration.small)}>
          <ThemedText variant="subhead" tone={error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion="polite" style={{ textAlign: align }}>
            {text}
          </ThemedText>
        </Animated.View>
      ) : null}
    </View>
  );
}
