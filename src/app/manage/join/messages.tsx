import { useLocalSearchParams } from 'expo-router';

import { ManageMessages } from '@/screens/manage/messages';

/** `?request=<id>`: a requester's conversation with us, before the place is theirs. */
export default function JoinMessagesRoute() {
  const { request } = useLocalSearchParams<{ request: string }>();
  return <ManageMessages request={request} />;
}
