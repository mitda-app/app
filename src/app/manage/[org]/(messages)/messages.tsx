import { useLocalSearchParams } from 'expo-router';

import { ManageMessages } from '@/screens/manage/messages';
import { VenueMenu } from '@/screens/manage/venue/shell';

/** `?about=<kind>:<id>&title=…`: the item the first message is about. */
export default function ManageMessagesRoute() {
  const { org, about, title } = useLocalSearchParams<{ org: string; about?: string; title?: string }>();
  return (
    <>
      <VenueMenu org={org} />
      <ManageMessages org={org} about={about} title={title} />
    </>
  );
}
