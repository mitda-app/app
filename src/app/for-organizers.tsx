import { t } from '@/i18n';
import { Organizers } from '@/screens/site/story/organizers';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/for-organizers', title: t('partners.meta.orgTitle'), description: t('partners.meta.orgBody'), image: ogImage('s', '/for-organizers'), request });
}

export default Organizers;
