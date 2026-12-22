import type { LoaderFunction } from 'expo-server';

import { api } from '@convex/_generated/api';
import { t } from '@/i18n';
import { LegalDocScreen, type LegalData } from '@/screens/legal/doc';
import { pageMeta, quick, tabTitle } from '@/utils/seo';

/** The newest version for the first HTML: the text stands there without a script. */
export const loader: LoaderFunction<LegalData> = () => quick(api.legal.page, { doc: 'partners' });

/** In the sitemap (docs/tech/SEO.md): title, snippet and canonical URL. */
export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/legal/partners', title: tabTitle(t('settings.partners')), description: t('site.meta.partnersBody'), request });
}

export default function PartnersRoute() {
  return <LegalDocScreen doc="partners" />;
}
