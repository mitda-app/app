import { ManageCosts } from '@/screens/manage/costs';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageCostsRoute() {
  const org = useOrg();
  return <ManageCosts org={org} />;
}
