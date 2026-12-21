import { useLocalSearchParams } from 'expo-router';

import { AdminOutreach } from '@/screens/manage/admin/outreach';

/** `?id=`: the Place beside the list on the desk. */
export default function AdminOutreachRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminOutreach selected={id} />;
}
