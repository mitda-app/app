import { useLocalSearchParams } from 'expo-router';

import { AdminContent } from '@/screens/manage/admin/content';

export default function AdminContentRoute() {
  const { filter } = useLocalSearchParams<{ filter?: string }>();
  return <AdminContent filter={filter} />;
}
