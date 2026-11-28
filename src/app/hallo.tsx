import { t } from '@/i18n';
import { Start } from '@/screens/site/index';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  const title = t('site.meta.startTitle');
  const description = t('site.meta.startBody');
  return { title, description, openGraph: { title, description, type: 'website', siteName: 'mitda', url: request?.url }, twitter: { card: 'summary' as const, title, description } };
}

export default Start;
