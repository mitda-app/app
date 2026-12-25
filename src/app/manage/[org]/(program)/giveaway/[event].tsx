import { useLocalSearchParams } from 'expo-router';

import { ManageGiveaway } from '@/screens/manage/giveaway';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageGiveawayRoute() {
  const org = useOrg();
  const { event } = useLocalSearchParams<{ event: string }>();
  return <ManageGiveaway org={org} eventId={event} />;
}
