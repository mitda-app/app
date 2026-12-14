import { t } from '@/i18n';
import { TestFlight } from '@/screens/site/testflight';
import { appMeta } from '@/utils/seo';

/** Sent to beta testers only: linked from nowhere, not in the sitemap, never indexed. */
export function generateMetadata() {
  return appMeta(t('site.beta.pageTitle'));
}

export default TestFlight;
