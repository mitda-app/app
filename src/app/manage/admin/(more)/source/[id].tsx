import { useLocalSearchParams } from 'expo-router';

import { AdminSource } from '@/screens/manage/admin/sources';

/** `id` may be `new`. */
export default function AdminSourceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminSource id={id} />;
}
