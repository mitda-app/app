import { t } from '@/i18n';
import { VenueStart } from '@/screens/site/venue-start';
import { appMeta } from '@/utils/seo';

/** The lead flow behind /for-places (docs/tech/SITE.md): a step of that page, so never indexed on its own. */
export function generateMetadata() {
  return appMeta(t('site.venues.start.pageTitle'));
}

export default VenueStart;
