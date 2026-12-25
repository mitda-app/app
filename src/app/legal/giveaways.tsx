import type { LoaderFunction } from 'expo-server';

import { api } from '@convex/_generated/api';
import { t } from '@/i18n';
import { LegalDocScreen, type LegalData } from '@/screens/legal/doc';
import { appMeta, quick } from '@/utils/seo';

/** The newest version for the first HTML, as the other legal pages; null until an admin has published one. */
export const loader: LoaderFunction<LegalData> = () => quick(api.legal.page, { doc: 'giveaways' });

/** Not in the index and not in the sitemap: it is read from a giveaway. */
export function generateMetadata() {
  return appMeta(t('settings.giveaways'));
}

export default function GiveawaysRoute() {
  return <LegalDocScreen doc="giveaways" />;
}
