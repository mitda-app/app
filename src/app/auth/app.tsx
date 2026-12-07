import { useEffect } from 'react';

import { useGoBack } from '@/components/sheet';
import { ThemedView } from '@/components/themed-view';
import { t } from '@/i18n';
import { appMeta, noindex } from '@/utils/seo';

// A secret link or a personal page: never in a search index (docs/tech/SEO.md).
export function generateMetadata() {
  return { ...appMeta(t('account.title')), ...noindex() };
}

/**
 * Android delivers the OAuth return (mitda://auth/app, or exp://…/--/auth/app in Expo Go) as a deep link, so the
 * router lands here. The auth session in sign-in.tsx already has the code: just step back to where sign-in started.
 */
export default function AppAuthReturn() {
  const back = useGoBack();
  useEffect(() => back(), [back]);
  return <ThemedView style={{ flex: 1 }} />;
}
