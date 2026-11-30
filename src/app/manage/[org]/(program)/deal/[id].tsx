import { useLocalSearchParams } from 'expo-router';

import { ManageDeal } from '@/screens/manage/content/deal';

export default function ManageDealRoute() {
  const { org, id } = useLocalSearchParams<{ org: string; id: string }>();
  return <ManageDeal org={org} id={id} />;
}
