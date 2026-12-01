import { useOrg, VenueStack } from '@/screens/manage/venue/shell';

// A page of this tab that is opened from outside it lands over the tab's root, so there is a way back.
export const unstable_settings = { anchor: 'messages' };

export default function VenueMessagesLayout() {
  const org = useOrg();
  return <VenueStack org={org} root="messages" path="/messages" />;
}
