import { useLocalSearchParams } from 'expo-router';

import { ManageEvent } from '@/screens/manage/content/event';

export default function ManageEventNewRoute() {
  const { org, from } = useLocalSearchParams<{ org: string; from?: string }>();
  return <ManageEvent org={org} from={from} />;
}
