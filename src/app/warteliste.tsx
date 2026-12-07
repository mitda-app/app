import { t } from '@/i18n';
import { WaitlistConfirm } from '@/screens/site/waitlist-confirm';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; a personal link, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('site.wait.pageTitle'));
}

export default WaitlistConfirm;
