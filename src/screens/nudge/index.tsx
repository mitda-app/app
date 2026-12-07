import { useConvexAuth } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { ProviderButtons } from '@/components/sign-in';
import { WavingHand } from '@/components/waving-hand';
import { markSize } from '@/constants/theme';
import { t } from '@/i18n';
import { nudgeState, saveNudgeState } from '@/utils/guest';
import { dismissed, type NudgeTrigger } from '@/utils/nudge';

/**
 * Sign-in nudge (/nudge?from=…), a native sheet after a vote, a deal or a saved plan (src/hooks/use-nudge.ts).
 * One tap to Apple/Google right here. Closing it (swipe, the web close button) counts as a dismissal.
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
    <Sheet
      kind="moment"
      hero={<WavingHand size={markSize.md} wave={1} />}
      title={t(`nudge.${from}.title`)}
      // The web has no push: where a promise needs one, it says what is true there (`bodyWeb`).
      body={t(`nudge.${from}.${process.env.EXPO_OS === 'web' ? 'bodyWeb' : 'body'}`, { defaultValue: t(`nudge.${from}.body`) })}>
      <ProviderButtons
        reserve
        more={
          <Button
            // The accent, not grey: a real way in for people without Apple or Google, not small print.
            variant="plain"
            label={t('auth.emailToggle')}
            onPress={() => {
              toEmail.current = true;
              router.replace('/welcome?email=1' as Href);
            }}
          />
        }
      />
    </Sheet>
  );
}
