import { ManageTeam } from '@/screens/manage/team';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageTeamRoute() {
  const org = useOrg();
  return <ManageTeam org={org} />;
}
