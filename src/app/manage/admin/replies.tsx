import { useLocalSearchParams } from 'expo-router';

import { AdminReplies } from '@/screens/manage/admin/replies';

/** `?id=` may be `new`. */
export default function AdminRepliesRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminReplies selected={id} />;
}
