import { t } from '@/i18n';
import { Partners } from '@/screens/site/story/partners';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/partners', title: t('partners.meta.hubTitle'), description: t('partners.meta.hubBody'), image: ogImage('s', '/partners'), request });
}

export default Partners;
