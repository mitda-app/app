import { useLocalSearchParams } from 'expo-router';

import { ManageEvent } from '@/screens/manage/content/event';

export default function ManageEventNewRoute() {
  const { org, from, date } = useLocalSearchParams<{ org: string; from?: string; date?: string }>();
  return <ManageEvent org={org} from={from} date={date} />;
}
