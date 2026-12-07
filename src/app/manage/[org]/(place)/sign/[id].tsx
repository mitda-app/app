import { useLocalSearchParams } from 'expo-router';

import { ManageSign } from '@/screens/manage/door-sign';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageSignRoute() {
  const org = useOrg();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManageSign org={org} placeId={id} />;
}
