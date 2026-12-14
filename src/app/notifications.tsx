import { NotificationsScreen } from '@/screens/account/mine';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('konto.push'));
}

export default NotificationsScreen;
