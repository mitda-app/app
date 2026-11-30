import { useLocalSearchParams } from 'expo-router';

import { ManageEvents } from '@/screens/manage/content/events';
import { VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageEventsRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return (
    <>
      <VenueMenu org={org} />
      <ManageEvents org={org} />
    </>
  );
}
