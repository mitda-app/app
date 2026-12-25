import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { GiveawayPage } from '@/screens/giveaway/page';
import { noindex, tabTitle } from '@/utils/seo';

/** A group's link into a Verlosung. Secret as an invitation's: never indexed, and the preview names nobody and no event. */
export function generateMetadata() {
  const title = t('giveaway.og.title');
  const description = t('giveaway.og.body');
  return { ...noindex(), title: tabTitle(t('giveaway.title')), description, openGraph: { title, description, type: 'website', siteName: 'mitda' } };
}

export default function GiveawayRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <GiveawayPage token={token} />;
}
