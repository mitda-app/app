import type { ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { PlansScreen } from '@/screens/plans';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('plans.title'));
}

export default function PlansRoute() {
  return <PlansScreen />;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('common.loadError')} />;
}
