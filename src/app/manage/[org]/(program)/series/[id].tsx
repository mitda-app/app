import { useLocalSearchParams } from 'expo-router';

import { ManageSeries } from '@/screens/manage/content/series';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageSeriesRoute() {
  const org = useOrg();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManageSeries org={org} id={id} />;
}
