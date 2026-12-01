import { ManageEvents } from '@/screens/manage/content/events';
import { useOrg, VenueMenu } from '@/screens/manage/venue/shell';

export default function ManageEventsRoute() {
  const org = useOrg();
  return (
    <>
      <VenueMenu org={org} />
      <ManageEvents org={org} />
    </>
  );
}
