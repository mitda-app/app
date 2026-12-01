import { useLocalSearchParams } from 'expo-router';

import { AdminEventRank } from '@/screens/manage/admin/program/pane';

/** An event's ranking: the editor behind the row on its page. */
export default function AdminEventRankRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminEventRank id={id} />;
}
