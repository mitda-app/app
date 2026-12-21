import { t } from '@/i18n';
import { Brands } from '@/screens/site/story/brands';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/for-brands', title: t('partners.meta.brandTitle'), description: t('partners.meta.brandBody'), image: ogImage('s', '/for-brands'), request });
}

export default Brands;
