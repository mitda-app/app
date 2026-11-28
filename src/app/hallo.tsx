import { t } from '@/i18n';
import { Start } from '@/screens/site/index';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/hallo', title: t('site.meta.startTitle'), description: t('site.meta.startBody'), image: ogImage('s', '/hallo'), request });
}

export default Start;
