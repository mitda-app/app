import { useLocalSearchParams } from 'expo-router';

import { AdminOutreach } from '@/screens/manage/admin/outreach';

/** `id`: the Place's id. */
export default function AdminOutreachPlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminOutreach selected={id} />;
}
