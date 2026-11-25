import { useLocalSearchParams } from 'expo-router';

import { ManageSeries } from '@/screens/manage/content/series';

export default function ManageSeriesNewRoute() {
  const { org, title, placeId } = useLocalSearchParams<{ org: string; title?: string; placeId?: string }>();
  return <ManageSeries org={org} title={title} placeId={placeId} />;
}
