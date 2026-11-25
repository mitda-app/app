import { useLocalSearchParams } from 'expo-router';

import { ManageClaim } from '@/screens/manage/claim';

export default function ManageClaimRoute() {
  const { place } = useLocalSearchParams<{ place: string }>();
  return <ManageClaim placeId={place} />;
}
