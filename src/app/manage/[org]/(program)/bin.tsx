import { TeamBin } from '@/screens/manage/bin';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageBinRoute() {
  const org = useOrg();
  return <TeamBin org={org} />;
}
