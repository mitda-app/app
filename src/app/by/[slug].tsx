import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { t } from '@/i18n';
import { AuthorSite, byTitle } from '@/screens/site/guides';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { authorPath } from '@/utils/guide';
import { appMeta, indexLive, pageMeta, quick } from '@/utils/seo';
import { snippet } from '@/utils/structured-data';

/**
 * Search and link previews, rendered on the server (docs/tech/SEO.md): the author's name and what they do, their own
 * words as the description. In the index once the app is out and they have a list; nobody by that address: never.
 */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const slug = String(params.slug);
  // An hour's bucket, so the server's query cache is shared between previews.
  const author = await quick(api.guides.author, { slug, now: queryClock(Date.now(), HOUR) });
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
  return <AuthorSite slug={slug} />;
}
