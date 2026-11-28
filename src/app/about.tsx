import { t } from '@/i18n';
import { About } from '@/screens/site/about';
import { ogImage, pageMeta } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/about', title: t('site.meta.aboutTitle'), description: t('site.meta.aboutBody'), image: ogImage('s', '/about'), request });
}

export default About;
