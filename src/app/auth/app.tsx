import { Redirect } from 'expo-router';
import { useEffect } from 'react';

import { Message } from '@/components/screen-state';
import { ThemedView } from '@/components/themed-view';
import { t } from '@/i18n';

/**
 * OAuth return page for the native app. Convex Auth only redirects to http(s), so Apple/Google land here in the
 * in-app browser, and this page hands the result to mitda://auth/app, which the app's auth session is waiting for.
 */
export default function AppAuthBounce() {
  useEffect(() => {
    if (process.env.EXPO_OS === 'web') window.location.replace(`mitda://auth/app${window.location.search}`);
  }, []);
  // Opened inside the app (e.g. via universal link): the in-app session already finished, go home.
  if (process.env.EXPO_OS !== 'web') return <Redirect href="/" />;
  return (
    <ThemedView style={{ flex: 1 }}>
      <Message icon="account" title={t('auth.backToApp')} />
    </ThemedView>
  );
}
