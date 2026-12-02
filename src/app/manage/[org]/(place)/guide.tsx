import { ManageGuide } from '@/screens/manage/guide';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageGuideRoute() {
  const org = useOrg();
  return <ManageGuide org={org} />;
}
