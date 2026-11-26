import type { ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { PlansScreen } from '@/screens/plans';

export default function PlansRoute() {
  return <PlansScreen />;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} body={t('feed.error')} />;
}
