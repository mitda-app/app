import Animated from 'react-native-reanimated';

import { fadeIn, fadeOut, slide, useHydrated } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { type } from '@/constants/theme';

/**
 * The one line that says how an action went: an error, or a quiet note ("Kopiert."). It always sits directly above the
 * action it belongs to (COMPONENTS.md "Feedback"). Fades in and out; read out by screen readers when it appears.
 * `reserve` keeps the line's height while it is empty, so a fit-to-content sheet doesn't jump. Without it the line makes
 * room when it comes: what follows it must glide there (`layout={slide}`), see MOTION.md "Like a set of gears".
 */
export function StatusLine({ text, error, align = 'left', reserve }: { text?: string; error?: boolean; align?: 'left' | 'center'; reserve?: boolean }) {
  // Web: a line in the server's HTML is just there (`entering` would hide it until hydration).
  const hydrated = useHydrated();
  if (!text && !reserve) return null;
  return (
    // Something above it comes or goes: the line glides along with what follows it. Not in a sheet (`reserve`): the OS moves that.
    <Animated.View layout={reserve ? undefined : slide} style={{ minHeight: reserve ? type.subhead.lineHeight : undefined }}>
      {text ? (
        <Animated.View key={text} entering={hydrated ? fadeIn : undefined} exiting={fadeOut}>
          <ThemedText variant="subhead" tone={error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion="polite" style={{ textAlign: align }}>
            {text}
          </ThemedText>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
