import { useLocalSearchParams } from 'expo-router';

import { AdminInbox } from '@/screens/manage/admin';

/** `?venue=<organizerId>`: only that venue's entries (the venue page links here). */
export default function AdminInboxRoute() {
  const { venue } = useLocalSearchParams<{ venue?: string }>();
  return <AdminInbox venue={venue} />;
}
