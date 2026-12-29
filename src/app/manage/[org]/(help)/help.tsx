import { ManageHelp } from '@/screens/manage/guided/help';
import { useOrg, VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageHelpRoute() {
  const org = useOrg();
  return (
    <>
      <VenueMenu org={org} />
      <ManageHelp org={org} />
    </>
  );
}
