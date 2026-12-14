import type { ErrorBoundaryProps } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { RouteError } from '@/components/page';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { t } from '@/i18n';
import { GuidesPage } from '@/screens/guide';
import { GuidesSite } from '@/screens/site/guides';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { indexLive, pageMeta, quick } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SEO.md). In the index once the app is out and there is a list to show. */
export async function generateMetadata(request: { url: string } | undefined) {
  const lists = await quick(api.guides.list, { citySlug: DEFAULT_CITY, now: queryClock(Date.now(), HOUR) });
  return pageMeta({
    path: '/lists',
    title: t('site.lists.meta.indexTitle', { city: DEFAULT_CITY_NAME }),
    description: t('site.lists.meta.indexBody', { city: DEFAULT_CITY_NAME }),
    index: indexLive && !!lists && lists.house.length + lists.people.length > 0,
    request,
  });
}

/** "Alle Listen" (docs/tech/GUIDES.md): a page of the public site on the web, the app's own page in the apps. */
export default process.env.EXPO_OS === 'web' ? GuidesSite : GuidesPage;

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} body={t('guides.error')} />;
}
