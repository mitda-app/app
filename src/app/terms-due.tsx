import { TermsDueScreen } from '@/screens/legal/sheets';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('privacy.terms.row'));
}

export default TermsDueScreen;
