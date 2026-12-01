import { useLocalSearchParams } from 'expo-router';

import { AdminInboxAccept } from '@/screens/manage/admin/inbox/pages';

/** `entry`: the request's inbox entry (`request:<id>`). */
export default function AdminInboxAcceptRoute() {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  return <AdminInboxAccept entryKey={entry} />;
}
