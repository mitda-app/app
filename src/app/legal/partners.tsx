import { t } from '@/i18n';
import { PartnersScreen } from '@/screens/legal';
import { pageMeta, tabTitle } from '@/utils/seo';

/** In the sitemap (docs/tech/SEO.md): title, snippet and canonical URL. */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/legal/partners', title: tabTitle(t('settings.partners')), description: t('site.meta.partnersBody'), request });
}

export default PartnersScreen;
