import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { InvitePage } from '@/screens/invite';
import { noindex } from '@/utils/seo';

/** Generic link preview: the invite is a secret, so nothing about the venue is rendered into the page head. */
export function generateMetadata() {
  return { title: t('manage.team.inviteTitle'), description: t('manage.team.inviteDescription'), ...noindex() };
}

export default function InviteRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <InvitePage token={token} />;
}
