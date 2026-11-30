import { useLocalSearchParams } from 'expo-router';

import { AdminDrop } from '@/screens/manage/admin/drop';

/** `?id=`: the drop beside the list on the desk (may be `new`). */
export default function AdminDropsRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminDrop selected={id} />;
}
