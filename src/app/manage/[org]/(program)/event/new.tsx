import { useLocalSearchParams } from 'expo-router';

import { ManageEvent } from '@/screens/manage/content/event';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageEventNewRoute() {
  const org = useOrg();
  const { from, date, place } = useLocalSearchParams<{ from?: string; date?: string; place?: string }>();
  return <ManageEvent org={org} from={from} date={date} place={place} />;
}
