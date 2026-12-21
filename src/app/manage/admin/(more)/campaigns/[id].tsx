import { useLocalSearchParams } from 'expo-router';

import { AdminCampaigns } from '@/screens/manage/admin/campaigns';

/** `id`: a campaign, or `new`. */
export default function AdminCampaignRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminCampaigns selected={id} />;
}
