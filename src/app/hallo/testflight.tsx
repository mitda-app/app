import { TestFlight } from '@/screens/site/testflight';
import { appMeta } from '@/utils/seo';

/** Handed out to beta testers only: linked from nowhere, not in the sitemap, never indexed. */
export function generateMetadata() {
  return appMeta('iPhone beta');
}

export default TestFlight;
