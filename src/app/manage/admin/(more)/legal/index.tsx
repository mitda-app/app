import { useLocalSearchParams } from 'expo-router';

import { AdminLegal } from '@/screens/manage/admin/legal';

/** `?id=`: the text beside the list on the desk. */
export default function AdminLegalRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminLegal selected={id} />;
}
