import { t } from '@/i18n';
import { Venues } from '@/screens/site/venues';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  const title = t('site.meta.venuesTitle');
  const description = t('site.meta.venuesBody');
  return { title, description, openGraph: { title, description, type: 'website', siteName: 'mitda', url: request?.url }, twitter: { card: 'summary' as const, title, description } };
}

export default Venues;
