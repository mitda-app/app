import type { ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { KinoPage } from '@/screens/kino';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('kino.title'));
}

export default KinoPage;

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('kino.error')} />;
}
