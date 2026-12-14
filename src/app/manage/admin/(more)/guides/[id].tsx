import { useLocalSearchParams } from 'expo-router';

import { AdminGuides } from '@/screens/manage/admin/guides';

/** `id`: a list (or `new`), or an author as `author-<id>` / `author-new`. */
export default function AdminGuideRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminGuides selected={id} />;
}
