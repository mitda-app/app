import type { LoaderFunction } from 'expo-server';
import { useLoaderData, type ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { useHydrated } from '@/components/motion';
import { RouteError } from '@/components/page';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { t } from '@/i18n';
import { GuidesPage } from '@/screens/guide';
import { GuidesSite, type Lists } from '@/screens/site/guides';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { indexLive, pageMeta, quick } from '@/utils/seo';

// An hour's bucket, so the server's query cache is shared between the preview, the first HTML and other visitors.
const listsNow = () => quick(api.guides.list, { citySlug: DEFAULT_CITY, now: queryClock(Date.now(), HOUR) });

/** The lists for the first HTML: the page stands in the server's HTML, not only after the script's query. */
export const loader: LoaderFunction<Lists | null> = () => listsNow();

/** Search and link previews, rendered on the server (docs/tech/SEO.md). In the index once the app is out and there is a list to show. */
export async function generateMetadata(request: { url: string } | undefined) {
  const lists = await listsNow();
  return pageMeta({
    path: '/lists',
    title: t('site.lists.meta.indexTitle', { city: DEFAULT_CITY_NAME }),
    description: t('site.lists.meta.indexBody', { city: DEFAULT_CITY_NAME }),
    index: indexLive && !!lists && lists.house.length + lists.people.length > 0,
    request,
  });
}

/** The page as the server rendered it: it starts from the lists in that HTML (`loader`). */
function Served() {
  return <GuidesSite initial={useLoaderData<typeof loader>()} />;
}

/**
 * "Alle Listen" (docs/tech/GUIDES.md): a page of the public site on the web, the app's own page in the apps. The loader's
 * lists are in the server's HTML only; opened inside the running app the live query alone is faster (as `/v/<token>`).
 */
export default function GuidesRoute() {
  const [served] = useState(!useHydrated());
  if (process.env.EXPO_OS !== 'web') return <GuidesPage />;
  return served ? <Served /> : <GuidesSite />;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('guides.error')} />;
}
