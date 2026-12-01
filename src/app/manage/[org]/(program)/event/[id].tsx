import { useLocalSearchParams } from 'expo-router';

import { ManageEvent } from '@/screens/manage/content/event';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageEventRoute() {
  const org = useOrg();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManageEvent org={org} id={id} />;
}
