import { useLocalSearchParams } from 'expo-router';

import { ManageActivity } from '@/screens/manage/activity';

export default function ManageActivityRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <ManageActivity org={org} />;
}
