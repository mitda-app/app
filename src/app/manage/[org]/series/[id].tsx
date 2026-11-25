import { useLocalSearchParams } from 'expo-router';

import { ManageSeries } from '@/screens/manage/content/series';

export default function ManageSeriesRoute() {
  const { org, id } = useLocalSearchParams<{ org: string; id: string }>();
  return <ManageSeries org={org} id={id} />;
}
