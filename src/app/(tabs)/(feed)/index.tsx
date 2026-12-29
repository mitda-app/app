import { usePathname, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { Desk } from '@/screens/desk';
import { Feed } from '@/screens/feed';
import { markSeen } from '@/utils/start';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('feed.title'));
}

export default function FeedRoute() {
  // The feed is on screen (not just mounted under a deep link): from now on mitda.de/ is the feed, not the start page.
  const path = usePathname();
  useEffect(() => {
    if (process.env.EXPO_OS === 'web' && path === '/') markSeen();
  }, [path]);
  return (
    <Desk>
      <Feed />
    </Desk>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('feed.error')} />;
}
