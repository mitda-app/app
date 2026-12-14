import { useConvexAuth } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { ProviderButtons } from '@/components/sign-in';
import { ThemedText } from '@/components/themed-text';
import { WavingHand } from '@/components/waving-hand';
import { colors, control, markSize, radius, space, useBrand, type icons } from '@/constants/theme';
import { clearAsk, pendingAsk, type AskThing } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { track } from '@/utils/funnel';
import { nudgeState, saveNudgeState } from '@/utils/guest';
import { dismissed, type NudgeTrigger } from '@/utils/nudge';

const ICON: Record<NudgeTrigger, keyof typeof icons> = {
  save: 'saved',
  follow: 'following',
  deal: 'deal',
  round: 'group',
  vote: 'vote',
  plan: 'plans',
  push: 'bell',
  less: 'thumbDown',
  visit: 'thanks',
};

/** What was tapped, in the hero's place: the sheet is about this thing, and it is one tap from being theirs. */
function Thing({ from, thing }: { from: NudgeTrigger; thing: AskThing }) {
  const brand = useBrand();
  // "Fast gemerkt": the action as started, for the triggers that have such a word.
  const almost = t(`nudge.${from}.almost`, { defaultValue: '' });
  const line = [thing.sub, almost].filter(Boolean).join(' · ');
  return (
    <View
      style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.fill }}>
      <View style={{ width: control.md, height: control.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: brand.accentContainer }}>
        <Icon name={ICON[from]} size="button" color={brand.onAccentContainer} />
      </View>
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="headline" numberOfLines={2}>
          {thing.title}
        </ThemedText>
        {line ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {line}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Sign-in sheet (/nudge?from=…): after a vote or a saved plan (`useNudge`), and for an action that needs an account
 * (`useGate`). It shows what was tapped (`pendingAsk`), else the hand. One tap to Apple/Google right here; the action
 * finishes by itself afterwards (`ResumeAsk`). Closing it (swipe, the web close button) counts as a dismissal.
 */
export function Nudge({ from }: { from: NudgeTrigger }) {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const toEmail = useRef(false);
  const signedIn = useRef(isAuthenticated);
  // Read once: the ask is cleared when it is finished, while this sheet is still closing.
  const [thing] = useState(() => pendingAsk()?.thing);
  useEffect(() => {
    signedIn.current = isAuthenticated;
  }, [isAuthenticated]);
  useEffect(
    () => () => {
      if (signedIn.current || toEmail.current) return;
      clearAsk();
      saveNudgeState(dismissed(nudgeState(), from, Date.now()));
    },
    [from],
  );
  // The web has no push: where a promise needs one, it says what is true there (`bodyWeb`).
  const body = t(`nudge.${from}.${process.env.EXPO_OS === 'web' ? 'bodyWeb' : 'body'}`, { defaultValue: t(`nudge.${from}.body`) });

  return (
    <Sheet
      kind="moment"
      hero={thing ? <Thing from={from} thing={thing} /> : <WavingHand size={markSize.md} wave={1} />}
      title={t(`nudge.${from}.title`)}
      body={body}
      footnote={t('next.trust')}>
      <ProviderButtons
        reserve
        onStart={() => track(`askGo_${from}`)}
        more={
          <Button
            // The accent, not grey: a real way in for people without Apple or Google, not small print.
            variant="plain"
            label={t('auth.emailToggle')}
            onPress={() => {
              toEmail.current = true;
              track(`askGo_${from}`);
              router.replace('/welcome?email=1' as Href);
            }}
          />
        }
      />
    </Sheet>
  );
}
