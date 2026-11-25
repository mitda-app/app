import { useLocalSearchParams } from 'expo-router';

import { ManageHome } from '@/screens/manage/home';

export default function ManageHomeRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <ManageHome org={org} />;
}
