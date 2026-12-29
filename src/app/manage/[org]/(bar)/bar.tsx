import { ManageBar } from '@/screens/manage/guided/bar';
import { useOrg, VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageBarRoute() {
  const org = useOrg();
  return (
    <>
      <VenueMenu org={org} />
      <ManageBar org={org} />
    </>
  );
}
