import { ManageActivity } from '@/screens/manage/activity';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageActivityRoute() {
  const org = useOrg();
  return <ManageActivity org={org} />;
}
