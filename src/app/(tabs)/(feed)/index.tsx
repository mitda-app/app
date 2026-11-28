import { usePathname, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { Feed } from '@/screens/feed';
import { markSeen } from '@/utils/start';

export default function FeedRoute() {
  // The feed is on screen (not just mounted under a deep link): from now on mitda.de/ is the feed, not the start page.
  const path = usePathname();
  useEffect(() => {
    if (process.env.EXPO_OS === 'web' && path === '/') markSeen();
  }, [path]);
  return <Feed />;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} body={t('feed.error')} />;
}
