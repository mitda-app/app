import { ManageRedemptions } from '@/screens/manage/redemptions';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageRedemptionsRoute() {
  const org = useOrg();
  return <ManageRedemptions org={org} />;
}
