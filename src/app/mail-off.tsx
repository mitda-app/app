import { t } from '@/i18n';
import { MailOff } from '@/screens/site/mail-off';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; a personal link, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('site.mailOff.pageTitle'));
}

export default MailOff;
