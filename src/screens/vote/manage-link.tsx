// The planner's own link (docs/tech/SHARING.md "Manage link"): a planner without an account is only known by their
// device, and a browser forgets (cleared storage, another in-app browser). `/v/<token>#k=<key>` brings the rights back.
import { useMutation } from 'convex/react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { slide, Swap } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { guestToken } from '@/utils/guest';
import { haptic } from '@/utils/haptics';

import { body, bold, web } from './options';

/**
 * Opened by the planner's own link: this device becomes a planner of the plan (`plans.claim`), and a toast says how it
 * went. The key sits behind the `#`, so it never reaches a server log, and it leaves the address bar at once: an
 * address copied from there afterwards is the plain vote link.
 */
export function useClaim(token: string) {
  const claim = useMutation(api.plans.claim);
  const toast = useToast();
  const router = useRouter();
  const fromRoute = useLocalSearchParams<{ '#'?: string }>()['#'];
  // Once per key: a second run for a new `claim`, `router` or `toast` would only repeat the toast.
  const claimKey = useEffectEvent((key: string) => {
    // Out of the router's state and out of the address bar, whichever of the two the browser shows.
    router.setParams({ '#': '' } as never);
    if (web) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    claim({ token, key, guestToken: guestToken() }).then(
      (ok) => {
        if (ok) haptic.success();
        toast.show(t(ok ? 'ask.keyOk' : 'ask.keyBad'));
      },
      () => toast.show(t('common.error')),
    );
  });
  useEffect(() => {
    const key = /^k=([\w-]{16,64})$/.exec(fromRoute || (web ? window.location.hash.slice(1) : ''))?.[1];
    if (key) claimKey(key);
  }, [fromRoute, token]);
}

/**
 * "Dein eigener Link.": offered to a planner without an account, on the plan itself. The button asks the server for a
 * fresh key; then it hands the link to the share sheet (a phone: notes, a mail to yourself) or copies it (a desktop).
 * Two taps on purpose: a browser only shares or copies right inside a tap, not after waiting for the server.
 */
export function ManageLink({ token }: { token: string }) {
  const mint = useMutation(api.plans.manageKey);
  const shareLink = useShareLink();
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState<string>();
  const [error, setError] = useState<string>();
  const get = async () => {
    setError(undefined);
    setBusy(true);
    try {
      setKey(await mint({ token, guestToken: guestToken() }));
    } catch {
      haptic.error();
      setError(t('ask.keyError'));
    }
    setBusy(false); // not in a `finally`: the compiler skips a component with one
  };
  return (
    <Animated.View layout={slide}>
      <Card>
        <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={bold}>
          {t('ask.keyTitle')}
        </ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel" style={body}>
          {t('ask.keyBody')}
        </ThemedText>
        <StatusLine text={error} error />
        <Animated.View layout={slide}>
          <Swap id={key ? 'share' : 'get'}>
            {key ? (
              <Button icon="share" label={t('action.shareLink')} onPress={() => shareLink(`/v/${token}#k=${key}`, t('ask.keyShare'))} />
            ) : (
              <Button variant="tonal" icon="link" label={t('ask.keyGet')} busy={busy} onPress={get} />
            )}
          </Swap>
        </Animated.View>
      </Card>
    </Animated.View>
  );
}
