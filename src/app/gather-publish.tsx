import { t } from '@/i18n';
import { GatherPublishSheet } from '@/screens/gather/publish';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('gather.ask.entry'));
}

export default GatherPublishSheet;
