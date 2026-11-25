import { useSignInWithEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { ThemedView } from '@/components/themed-view';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

/** Landing page of the emailed sign-in link (web, or the app via universal link). Works only on the device that asked. */
export default function MagicLinkRoute() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const state = useSignInWithEmailMagicLink(api.auth, { emailCode: code ?? '' });

  useEffect(() => {
    if (state.status !== 'complete') return;
    haptic.success();
    router.replace('/');
  }, [state.status, router]);

  return (
    <ThemedView style={{ flex: 1, padding: space.lg }}>
      {state.status === 'error' ? (
        <Message
          icon="empty"
          title={t('auth.linkFailedTitle')}
          body={state.userError.error === 'MISSING_SECRET' ? t('auth.linkOtherDevice') : t('auth.linkExpired')}
          action={{ label: t('auth.tryAgain'), onPress: () => router.replace('/account') }}
        />
      ) : (
        <Skeleton height={44} />
      )}
    </ThemedView>
  );
}
