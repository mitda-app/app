import { useLocalSearchParams } from 'expo-router';

import { ManageSeriesList } from '@/screens/manage/content/series';

export default function ManageSeriesListRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <ManageSeriesList org={org} />;
}
