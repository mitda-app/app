import { t } from '@/i18n';
import { About } from '@/screens/site/about';

/** Search and link previews, rendered on the server (docs/tech/SITE.md). */
export function generateMetadata(request: { url: string } | undefined) {
  const title = t('site.meta.aboutTitle');
  const description = t('site.meta.aboutBody');
  return { title, description, openGraph: { title, description, type: 'website', siteName: 'mitda', url: request?.url }, twitter: { card: 'summary' as const, title, description } };
}

export default About;
