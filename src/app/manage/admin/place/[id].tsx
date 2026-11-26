import { useLocalSearchParams } from 'expo-router';

import { AdminContent } from '@/screens/manage/admin/content';

/** `id` may be `new`. */
export default function AdminPlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminContent selected={id} />;
}
