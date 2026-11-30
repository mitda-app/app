import { useLocalSearchParams } from 'expo-router';

import { ManageEvent } from '@/screens/manage/content/event';

export default function ManageEventRoute() {
  const { org, id } = useLocalSearchParams<{ org: string; id: string }>();
  return <ManageEvent org={org} id={id} />;
}
