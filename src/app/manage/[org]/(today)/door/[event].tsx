import { useLocalSearchParams } from 'expo-router';

import { ManageDoor } from '@/screens/manage/giveaway/door';
import { useOrg } from '@/screens/manage/venue/shell';

/** In "Heute", the one tab staff have too. */
export default function ManageDoorRoute() {
  const org = useOrg();
  const { event } = useLocalSearchParams<{ event: string }>();
  return <ManageDoor org={org} eventId={event} />;
}
