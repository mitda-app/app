import { useLocalSearchParams } from 'expo-router';

import { ManageDeal } from '@/screens/manage/content/deal';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageDealRoute() {
  const org = useOrg();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManageDeal org={org} id={id} />;
}
