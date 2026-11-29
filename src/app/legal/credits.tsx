import { t } from '@/i18n';
import { CreditsScreen } from '@/screens/legal';
import { appMeta } from '@/utils/seo';

/** Reached from Einstellungen only: not in the sitemap, never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('settings.credits'));
}

export default CreditsScreen;
