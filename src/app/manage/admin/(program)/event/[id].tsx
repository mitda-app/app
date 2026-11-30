import { useLocalSearchParams } from 'expo-router';

import { AdminEvent } from '@/screens/manage/admin/program/event';

export default function AdminEventRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminEvent id={id} />;
}
