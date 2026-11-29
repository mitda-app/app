import { useSignInWithEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { ThemedView } from '@/components/themed-view';
import { space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { ASKED } from '@/screens/vote/next-step';
import { visitorPlatform } from '@/utils/app-links';
import { store } from '@/utils/guest';
import { track } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';

// A secret link or a personal page: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

/** Landing page of the emailed sign-in link (web, or the app via universal link). Works only on the device that asked. */
export default function MagicLinkRoute() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const state = useSignInWithEmailMagicLink(api.auth, { emailCode: code ?? '' });

  useEffect(() => {
    if (state.status !== 'complete') return;
    haptic.success();
    // Asked for on a vote page ("Ergebnis per Mail"): back to that plan, not the feed.
    const back = store.get(ASKED);
    router.replace(back?.startsWith('/v/') ? (back as Href) : '/');
  }, [state.status, router]);

  // The link was opened somewhere else than it was asked for (a mail app's own browser): how often decides whether a
  // typed code is worth building (docs/tech/CONVERSION.md).
  const otherDevice = state.status === 'error' && state.userError.error === 'MISSING_SECRET';
  useEffect(() => {
    if (otherDevice) track('linkfail');
  }, [otherDevice]);
  // A phone's browser without the secret: most likely it was asked for in the app and the mail app did not hand the link
  // over (in-app browsers skip universal links). The app's own scheme opens the same page there; a failed try burns nothing.
  const inApp = otherDevice && process.env.EXPO_OS === 'web' && !!code && visitorPlatform() !== null;

  return (
    <ThemedView style={{ flex: 1, padding: space.lg, justifyContent: state.status === 'error' ? 'center' : undefined }}>
      {/* The skeleton fades into the message, never a blink. */}
      <Swap id={state.status === 'error' ? 'error' : 'wait'}>
        {state.status === 'error' ? (
          <Message
            icon="empty"
            title={t('auth.linkFailedTitle')}
            body={state.userError.error === 'MISSING_SECRET' ? t('auth.linkOtherDevice') : t('auth.linkExpired')}
            action={
              inApp
                ? { label: t('auth.openInApp'), onPress: () => Linking.openURL(`mitda://auth/link?code=${encodeURIComponent(code)}`) }
                : { label: t('auth.tryAgain'), onPress: () => router.replace('/account') }
            }
          />
        ) : (
          <Skeleton height={touchTarget} />
        )}
      </Swap>
    </ThemedView>
  );
}
