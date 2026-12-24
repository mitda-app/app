import { t } from '@/i18n';
import { HelpHome } from '@/screens/site/help';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md "Help"). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/help', title: t('site.help.metaTitle'), description: t('site.help.metaBody'), image: ogImage('s', '/help'), request });
}

export default HelpHome;
