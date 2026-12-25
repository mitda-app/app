import { t } from '@/i18n';
import { Changelog } from '@/screens/site/changelog';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md "Changelog"). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/changelog', title: t('site.changelog.metaTitle'), description: t('site.changelog.metaBody'), image: ogImage('s', '/changelog'), request });
}

export default Changelog;
