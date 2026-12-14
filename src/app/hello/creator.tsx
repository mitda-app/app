import { t } from '@/i18n';
import { Creator } from '@/screens/site/creator';
import { appMeta } from '@/utils/seo';

/** Sent to creators and local pages only: linked from nowhere, not in the sitemap, never indexed. */
export function generateMetadata() {
  return appMeta(t('site.creator.pageTitle'));
}

export default Creator;
