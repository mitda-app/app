import { useLocalSearchParams } from 'expo-router';

import { AdminSources } from '@/screens/manage/admin/sources';

/** `id` may be `new`. */
export default function AdminSourceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminSources selected={id} />;
}
