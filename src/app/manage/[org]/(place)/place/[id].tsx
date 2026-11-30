import { useLocalSearchParams } from 'expo-router';

import { ManagePlace } from '@/screens/manage/place';

export default function ManagePlaceRoute() {
  const { org, id } = useLocalSearchParams<{ org: string; id: string }>();
  return <ManagePlace org={org} id={id} />;
}
