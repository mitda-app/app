import { useLocalSearchParams } from 'expo-router';

import { ManageRedemptions } from '@/screens/manage/redemptions';

export default function ManageRedemptionsRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <ManageRedemptions org={org} />;
}
