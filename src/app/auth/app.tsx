import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { ThemedView } from '@/components/themed-view';

/**
 * Android delivers the OAuth return (mitda://auth/app, or exp://…/--/auth/app in Expo Go) as a deep link, so the
 * router lands here. The auth session in sign-in.tsx already has the code: just step back to where sign-in started.
 */
export default function AppAuthReturn() {
  const router = useRouter();
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return <ThemedView style={{ flex: 1 }} />;
}
