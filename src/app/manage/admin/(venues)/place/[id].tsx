import { useLocalSearchParams } from 'expo-router';

import { AdminPlace } from '@/screens/manage/admin/place';

/** `id` may be `new`. */
export default function AdminPlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminPlace id={id} />;
}
