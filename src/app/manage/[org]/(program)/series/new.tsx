import { useLocalSearchParams } from 'expo-router';

import { ManageSeries } from '@/screens/manage/content/series';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageSeriesNewRoute() {
  const org = useOrg();
  const { title, placeId } = useLocalSearchParams<{ title?: string; placeId?: string }>();
  return <ManageSeries org={org} title={title} placeId={placeId} />;
}
