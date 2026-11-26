import { useConvexAuth } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ProviderButtons } from '@/components/sign-in';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WavingHand } from '@/components/waving-hand';
import { MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import { nudgeState, saveNudgeState } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { dismissed, type NudgeTrigger } from '@/utils/nudge';

/**
 * Sign-in nudge (/nudge?from=…), a native sheet after a vote, a deal or a saved plan (src/hooks/use-nudge.ts).
 * One tap to Apple/Google right here. Closing it any way (Später, swipe) counts as a dismissal.
 */
export function Nudge({ from }: { from: NudgeTrigger }) {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const toEmail = useRef(false);
  const signedIn = useRef(isAuthenticated);
  useEffect(() => {
    signedIn.current = isAuthenticated;
  }, [isAuthenticated]);
  useEffect(
    () => () => {
      if (!signedIn.current && !toEmail.current) saveNudgeState(dismissed(nudgeState(), from, Date.now()));
    },
    [from],
  );

  return (
    <ThemedView style={{ padding: space.xl, paddingTop: space.xxl, gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
      <WavingHand size={64} wave={1} />
      <View style={{ gap: space.sm }}>
        <ThemedText variant="displaySmall" accessibilityRole="header">
          {t(`nudge.${from}.title`)}
        </ThemedText>
        <ThemedText tone="secondaryLabel">{t(`nudge.${from}.body`)}</ThemedText>
      </View>
      <ProviderButtons />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Button
          variant="plain"
          tone="secondaryLabel"
          label={t('auth.emailToggle')}
          style={{ paddingHorizontal: 0 }}
          onPress={() => {
            haptic.tap();
            toEmail.current = true;
            router.replace('/welcome?email=1' as Href);
          }}
        />
        <Button
          variant="plain"
          tone="secondaryLabel"
          label={t('nudge.later')}
          style={{ paddingHorizontal: 0 }}
          onPress={() => {
            haptic.tap();
            router.back();
          }}
        />
      </View>
    </ThemedView>
  );
}
