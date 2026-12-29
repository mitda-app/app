import { useOrg, VenueStack } from '@/screens/manage/venue/shell';

// A page of this tab that is opened from outside it (the conversation, from a push or a mail) lands over the tab's root, so there is a way back.
export const unstable_settings = { anchor: 'help' };

export default function VenueHelpLayout() {
  const org = useOrg();
  return <VenueStack org={org} root="help" path="/help" />;
}
