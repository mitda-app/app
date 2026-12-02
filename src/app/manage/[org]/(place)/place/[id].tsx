import { useLocalSearchParams } from 'expo-router';

import { ManagePlace } from '@/screens/manage/place';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManagePlaceRoute() {
  const org = useOrg();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManagePlace org={org} id={id} />;
}
