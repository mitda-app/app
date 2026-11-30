import { useLocalSearchParams } from 'expo-router';

import { VenueStack } from '@/screens/manage/venue/shell';

// A page of this tab that is opened from outside it lands over the tab's root, so there is a way back.
export const unstable_settings = { anchor: 'place/index' };

export default function VenuePlaceLayout() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <VenueStack org={org} root="place/index" path="/place" />;
}
