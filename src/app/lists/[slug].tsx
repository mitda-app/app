import { useLocalSearchParams, type ErrorBoundaryProps } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { GuidePage } from '@/screens/guide';
import { GuideSite } from '@/screens/site/guides';
import { queryClock } from '@/utils/clock';
import { guidePath } from '@/utils/guide';
import { appMeta, indexLive, pageMeta, quick } from '@/utils/seo';
import { snippet } from '@/utils/structured-data';

/**
 * Search and link previews, rendered on the server (docs/tech/SEO.md): the list's own title and its intro. In the index
 * once the app is out, like event and place pages; a list that is not there (or holds nothing right now) never.
 */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const slug = String(params.slug);
  // An hour's bucket, so the server's query cache is shared between previews.
  const guide = await quick(api.guides.get, { slug, now: queryClock(Date.now(), HOUR) });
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
  return process.env.EXPO_OS === 'web' ? <GuideSite slug={slug} /> : <GuidePage slug={slug} />;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} body={t('guides.error')} />;
}
