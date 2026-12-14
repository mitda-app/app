import { useLocalSearchParams } from 'expo-router';

import { AdminGuides } from '@/screens/manage/admin/guides';

/** `?id=`: the list or author beside the lists on the desk (`new`, `author-<id>`, `author-new`). */
export default function AdminGuidesRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminGuides selected={id} />;
}
