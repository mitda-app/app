import { useLocalSearchParams } from 'expo-router';

import { ManageDeal } from '@/screens/manage/content/deal';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageDealNewRoute() {
  const org = useOrg();
  const { from, preset } = useLocalSearchParams<{ from?: string; preset?: string }>();
  return <ManageDeal org={org} from={from} tonight={preset === 'tonight'} />;
}
