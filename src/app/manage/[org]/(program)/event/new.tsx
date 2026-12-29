import { useLocalSearchParams } from 'expo-router';

import { ManageEvent } from '@/screens/manage/content/event';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageEventNewRoute() {
  const org = useOrg();
  // `form`: the long form asked for ("Was anderes"). A copy always opens it, filled in; else three questions.
  const { from, date, place, form } = useLocalSearchParams<{ from?: string; date?: string; place?: string; form?: string }>();
  return <ManageEvent org={org} from={from} date={date} place={place} guided={!from && !form} />;
}
