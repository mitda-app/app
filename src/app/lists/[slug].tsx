import type { LoaderFunction } from 'expo-server';
import { useLoaderData, useLocalSearchParams, type ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { useHydrated } from '@/components/motion';
import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { GuidePage } from '@/screens/guide';
import { GuideSite, type Guide } from '@/screens/site/guides';
import { queryClock } from '@/utils/clock';
import { guidePath } from '@/utils/guide';
import { appMeta, indexLive, pageMeta, quick } from '@/utils/seo';
import { snippet } from '@/utils/structured-data';

// An hour's bucket, so the server's query cache is shared between the preview, the first HTML and other visitors.
const guideNow = (slug: string) => quick(api.guides.get, { slug, now: queryClock(Date.now(), HOUR) });

/** The list for the first HTML: the page stands in the server's HTML, not only after the script's query. */
export const loader: LoaderFunction<Guide | null> = (_request, params) => guideNow(String(params.slug));

/**
 * Search and link previews, rendered on the server (docs/tech/SEO.md): the list's own title and its intro. In the index
 * once the app is out, like event and place pages; a list that is not there (or holds nothing right now) never.
 */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const slug = String(params.slug);
  const guide = await guideNow(slug);
  if (!guide) return appMeta('mitda');
  return pageMeta({
    path: guidePath(slug),
    title: `${guide.title} · mitda`,
    description: guide.intro ? snippet(guide.intro) : t('site.lists.meta.listBody', { title: guide.title, name: guide.author.name }),
    index: indexLive && guide.rows.length > 0,
    request,
  });
}

/** One curated list by its address (docs/tech/GUIDES.md): a page of the public site on the web, the app's own page in the apps. */
export default function GuideRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  // The loader's list is in the server's HTML only; opened inside the running app the live query alone is faster (as `/v/<token>`).
  const [served] = useState(!useHydrated());
  if (process.env.EXPO_OS !== 'web') return <GuidePage slug={slug} />;
  return served ? <Served slug={slug} /> : <GuideSite slug={slug} />;
}

/** The page as the server rendered it: it starts from the list in that HTML (`loader`). */
function Served({ slug }: { slug: string }) {
  return <GuideSite slug={slug} initial={useLoaderData<typeof loader>()} />;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('guides.error')} />;
}
