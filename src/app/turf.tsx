import { RevierScreen } from '@/screens/account/revier';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('konto.revier.title'));
}

export default RevierScreen;
