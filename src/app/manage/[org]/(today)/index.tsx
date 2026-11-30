import { useLocalSearchParams } from 'expo-router';

import { ManageHome } from '@/screens/manage/home';
import { VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageHomeRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return (
    <>
      <VenueMenu org={org} />
      <ManageHome org={org} />
    </>
  );
}
