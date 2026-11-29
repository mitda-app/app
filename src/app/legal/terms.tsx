import { t } from '@/i18n';
import { TermsScreen } from '@/screens/legal';
import { pageMeta, tabTitle } from '@/utils/seo';

/** In the sitemap (docs/tech/SEO.md): title, snippet and canonical URL. */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/legal/terms', title: tabTitle(t('settings.terms')), description: t('site.meta.termsBody'), request });
}

export default TermsScreen;
