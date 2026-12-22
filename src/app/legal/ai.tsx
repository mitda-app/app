import { t } from '@/i18n';
import { AiScreen } from '@/screens/legal';
import { pageMeta, tabTitle } from '@/utils/seo';

/** In the sitemap (docs/tech/SEO.md): title, snippet and canonical URL. */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/legal/ai', title: tabTitle(t('settings.ai')), description: t('site.meta.aiBody'), request });
}

export default AiScreen;
