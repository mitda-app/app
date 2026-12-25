import { useLocalSearchParams } from 'expo-router';

import { AdminInbox } from '@/screens/manage/admin';

/** `?venue=<organizerId>`: only that venue's entries (the venue page links here). `?lane=`: the lane it opens on (`find`: what the sources ask; `complete`: the new places with nothing missing). */
export default function AdminInboxRoute() {
  const { venue, lane } = useLocalSearchParams<{ venue?: string; lane?: string }>();
  return <AdminInbox venue={venue} lane={lane} />;
}
