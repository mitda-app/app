import { useLocalSearchParams } from 'expo-router';

import { ManageEvents } from '@/screens/manage/content/events';
import { ManageDeals, ProgramTabs } from '@/screens/manage/guided/deals';
import { useOrg, VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageEventsRoute() {
  const org = useOrg();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return (
    <>
      <VenueMenu org={org} />
      {tab === 'deals' ? <ManageDeals org={org} /> : <ManageEvents org={org} top={<ProgramTabs tab="events" />} />}
    </>
  );
}
