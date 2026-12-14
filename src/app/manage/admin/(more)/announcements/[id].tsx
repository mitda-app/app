import { useLocalSearchParams } from 'expo-router';

import { AdminAnnouncements } from '@/screens/manage/admin/announcements';

/** `id` may be `new`. */
export default function AdminAnnouncementRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminAnnouncements selected={id} />;
}
