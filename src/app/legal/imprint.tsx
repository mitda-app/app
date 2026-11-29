import { t } from '@/i18n';
import { ImprintScreen } from '@/screens/legal';
import { pageMeta, tabTitle } from '@/utils/seo';

/** In the sitemap (docs/tech/SEO.md): title, snippet and canonical URL. */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/legal/imprint', title: tabTitle(t('settings.imprint')), description: t('site.meta.imprintBody'), request });
}

export default ImprintScreen;
