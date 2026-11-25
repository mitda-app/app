import { useLocalSearchParams } from 'expo-router';

import { ManageEvents } from '@/screens/manage/content/events';

export default function ManageEventsRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <ManageEvents org={org} />;
}
