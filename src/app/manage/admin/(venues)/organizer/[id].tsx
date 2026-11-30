import { useLocalSearchParams } from 'expo-router';

import { AdminOrganizers } from '@/screens/manage/admin/organizers';

/** `id` may be `new`. */
export default function AdminOrganizerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminOrganizers selected={id} />;
}
