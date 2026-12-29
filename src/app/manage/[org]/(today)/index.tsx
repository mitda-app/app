import { useLocalSearchParams } from 'expo-router';

import { ManageHome } from '@/screens/manage/home';
import { useOrg, VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageHomeRoute() {
  const org = useOrg();
  // `?show=event|deal|hours`: "Zeig's mir" on the help tab points at that button.
  const { show } = useLocalSearchParams<{ show?: string }>();
  return (
    <>
      <VenueMenu org={org} bell />
      <ManageHome org={org} show={show} />
    </>
  );
}
