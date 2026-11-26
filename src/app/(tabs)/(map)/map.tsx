import type { ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { MapScreen } from '@/screens/map';

export default function MapRoute() {
  return <MapScreen />;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} body={t('feed.error')} />;
}
