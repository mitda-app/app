import { ManagePlace } from '@/screens/manage/place';
import { useOrg, VenueMenu } from '@/screens/manage/venue/shell';

export default function ManagePlaceTabRoute() {
  const org = useOrg();
  return (
    <>
      <VenueMenu org={org} />
      <ManagePlace org={org} />
    </>
  );
}
