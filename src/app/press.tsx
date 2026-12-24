import { t } from '@/i18n';
import { Press } from '@/screens/site/press';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md "Press"). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/press', title: t('site.press.metaTitle'), description: t('site.press.metaBody'), image: ogImage('s', '/press'), request });
}

export default Press;
