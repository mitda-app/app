import { useLocalSearchParams } from 'expo-router';

import { AdminInboxItem } from '@/screens/manage/admin/inbox/pages';

/** One entry of the Eingang on a phone. `entry`: the entry; `lane`, `venue`: the list's filter, so "next" stays in it. */
export default function AdminInboxItemRoute() {
  const { entry, lane, venue } = useLocalSearchParams<{ entry?: string; lane?: string; venue?: string }>();
  return <AdminInboxItem entryKey={entry} lane={lane} venue={venue} />;
}
