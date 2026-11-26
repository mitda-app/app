import { useLocalSearchParams } from 'expo-router';

import { AdminDrop } from '@/screens/manage/admin/drop';

/** `id` may be `new`. */
export default function AdminDropRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminDrop selected={id} />;
}
