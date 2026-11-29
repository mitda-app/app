import { useLocalSearchParams } from 'expo-router';

import { ManageGuide } from '@/screens/manage/guide';

export default function ManageGuideRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <ManageGuide org={org} />;
}
