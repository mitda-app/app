import { useLocalSearchParams } from 'expo-router';

import { ManageEvent } from '@/screens/manage/content/event';

export default function ManageEventNewRoute() {
  const { org, from, date, place } = useLocalSearchParams<{ org: string; from?: string; date?: string; place?: string }>();
  return <ManageEvent org={org} from={from} date={date} place={place} />;
}
