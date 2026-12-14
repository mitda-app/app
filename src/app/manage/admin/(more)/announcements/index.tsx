import { useLocalSearchParams } from 'expo-router';

import { AdminAnnouncements } from '@/screens/manage/admin/announcements';

/** `?id=`: the announcement beside the list on the desk (may be `new`). */
export default function AdminAnnouncementsRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminAnnouncements selected={id} />;
}
