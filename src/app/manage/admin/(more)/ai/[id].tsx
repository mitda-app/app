import { useLocalSearchParams } from 'expo-router';

import { AdminAi } from '@/screens/manage/admin/ai';

export default function AdminAiTaskRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminAi selected={id} />;
}
