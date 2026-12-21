import type { LoaderFunction } from 'expo-server';
import { useLoaderData, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { useHydrated } from '@/components/motion';
import { t } from '@/i18n';
import { AuthorSite, byTitle, type Author } from '@/screens/site/guides';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { authorPath } from '@/utils/guide';
import { appMeta, indexLive, pageMeta, quick } from '@/utils/seo';
import { snippet } from '@/utils/structured-data';

// An hour's bucket, so the server's query cache is shared between the preview, the first HTML and other visitors.
const authorNow = (slug: string) => quick(api.guides.author, { slug, now: queryClock(Date.now(), HOUR) });

/** The author for the first HTML (web): the page stands in the server's HTML, not only after the script's query. */
export const loader: LoaderFunction<Author | null> = (_request, params) => authorNow(String(params.slug));

/**
 * Search and link previews, rendered on the server (docs/tech/SEO.md): the author's name and what they do, their own
 * words as the description. In the index once the app is out and they have a list; nobody by that address: never.
 */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const slug = String(params.slug);
  const author = await authorNow(slug);
  if (!author) return appMeta('mitda');
  return pageMeta({
    path: authorPath(slug),
    title: `${byTitle(author)} · mitda`,
    description: author.bio ? snippet(author.bio) : author.house ? t('guides.author.noteHouse') : t('site.lists.meta.authorBody', { name: author.name, city: author.city?.name ?? DEFAULT_CITY_NAME }),
    index: indexLive && author.guides.length > 0,
    request,
  });
}

/** Who writes a list, on their own address (docs/tech/SITE.md): a page of the public site, pushed in the apps. */
export default function AuthorRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  // The loader's author is in the server's HTML only; opened inside the running app (web or native) the live query alone
  // is faster (as `/v/<token>`).
  const [served] = useState(!useHydrated());
  return served ? <Served slug={slug} /> : <AuthorSite slug={slug} />;
}

/** The page as the server rendered it: it starts from the author in that HTML (`loader`). */
function Served({ slug }: { slug: string }) {
  return <AuthorSite slug={slug} initial={useLoaderData<typeof loader>()} />;
}
