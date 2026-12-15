import { useLocalSearchParams } from 'expo-router';

import { ManageLink } from '@/screens/manage/link-page';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageLinkRoute() {
  const org = useOrg();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManageLink org={org} placeId={id} />;
}
