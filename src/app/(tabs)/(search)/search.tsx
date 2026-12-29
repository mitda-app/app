import type { ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { Desk } from '@/screens/desk';
import { Search } from '@/screens/search';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('search.title'));
}

export default function SearchRoute() {
  return (
    <Desk>
      <Search />
    </Desk>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('common.loadError')} />;
}
