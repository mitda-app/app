import { useLocalSearchParams } from 'expo-router';

import { VenueOrg, VenueTabs } from '@/screens/manage/venue/shell';

// A venue opens on "Heute", not whichever tab the navigator would pick.
export const unstable_settings = { anchor: '(today)' };

export default function VenueLayoutRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return (
    <VenueOrg.Provider value={org}>
      <VenueTabs org={org} />
    </VenueOrg.Provider>
  );
}
