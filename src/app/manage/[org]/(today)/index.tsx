import { ManageHome } from '@/screens/manage/home';
import { useOrg, VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageHomeRoute() {
  const org = useOrg();
  return (
    <>
      <VenueMenu org={org} bell />
      <ManageHome org={org} />
    </>
  );
}
