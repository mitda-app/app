import { t } from '@/i18n';
import { KinoFilterSheet } from '@/screens/kino/filter-sheet';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('kino.filterOpen'));
}

export default KinoFilterSheet;
