import { t } from '@/i18n';
import { PrivacyScreen } from '@/screens/legal';
import { pageMeta, tabTitle } from '@/utils/seo';

/** In the sitemap (docs/tech/SEO.md): title, snippet and canonical URL. */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/legal/privacy', title: tabTitle(t('settings.privacy')), description: t('site.meta.privacyBody'), request });
}

export default PrivacyScreen;
