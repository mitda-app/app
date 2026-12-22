import type { LoaderFunction } from 'expo-server';

import { api } from '@convex/_generated/api';
import { t } from '@/i18n';
import { LegalDocScreen, type LegalData } from '@/screens/legal/doc';
import { pageMeta, quick, tabTitle } from '@/utils/seo';

/** The newest version for the first HTML: the text stands there without a script. */
export const loader: LoaderFunction<LegalData> = () => quick(api.legal.page, { doc: 'privacy' });

/** In the sitemap (docs/tech/SEO.md): title, snippet and canonical URL. */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/legal/privacy', title: tabTitle(t('settings.privacy')), description: t('site.meta.privacyBody'), request });
}

export default function PrivacyRoute() {
  return <LegalDocScreen doc="privacy" />;
}
