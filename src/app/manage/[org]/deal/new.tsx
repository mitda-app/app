import { useLocalSearchParams } from 'expo-router';

import { ManageDeal } from '@/screens/manage/content/deal';

export default function ManageDealNewRoute() {
  const { org, from, preset } = useLocalSearchParams<{ org: string; from?: string; preset?: string }>();
  return <ManageDeal org={org} from={from} tonight={preset === 'tonight'} />;
}
