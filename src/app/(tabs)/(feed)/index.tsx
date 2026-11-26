import type { ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { Feed } from '@/screens/feed';

export default function FeedRoute() {
  return <Feed />;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} body={t('feed.error')} />;
}
