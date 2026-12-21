import { useLocalSearchParams } from 'expo-router';

import { AdminAi } from '@/screens/manage/admin/ai';

/** `?id=`: the task beside the list on the desk. */
export default function AdminAiRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminAi selected={id} />;
}
