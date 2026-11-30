import { useLocalSearchParams } from 'expo-router';

import { AdminOrganizers } from '@/screens/manage/admin/organizers';

/** `?id=`: the venue beside the list on the desk (may be `new`). */
export default function AdminOrganizersRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminOrganizers selected={id} />;
}
