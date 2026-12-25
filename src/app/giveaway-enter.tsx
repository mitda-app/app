import { t } from '@/i18n';
import { GiveawayEnterSheet } from '@/screens/giveaway/enter';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('giveaway.who.title'));
}

export default GiveawayEnterSheet;
