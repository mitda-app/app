import { t } from '@/i18n';
import { Places } from '@/screens/site/story/places';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/for-places', title: t('site.meta.venuesTitle'), description: t('site.meta.venuesBody'), image: ogImage('s', '/for-places'), request });
}

export default Places;
