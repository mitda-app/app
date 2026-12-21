import { useLocalSearchParams } from 'expo-router';

import { AdminSources } from '@/screens/manage/admin/sources';

/** `?id=`: the source beside the list on the desk (may be `new`). */
export default function AdminSourcesRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminSources selected={id} />;
}
