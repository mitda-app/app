import { useLocalSearchParams } from 'expo-router';

import { ManagePlace } from '@/screens/manage/place';
import { VenueMenu } from '@/screens/manage/venue/shell';

export default function ManagePlaceTabRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return (
    <>
      <VenueMenu org={org} />
      <ManagePlace org={org} />
    </>
  );
}
