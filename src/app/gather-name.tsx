import { t } from '@/i18n';
import { GatherNameSheet } from '@/screens/gather/page';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('gather.page.askName'));
}

export default GatherNameSheet;
