import { useLocalSearchParams } from 'expo-router';

import { AdminPlaceSite } from '@/screens/manage/admin/place';

/** The size and entrances of a place: the editor behind the cell on its page. */
export default function AdminPlaceSiteRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminPlaceSite id={id} />;
}
