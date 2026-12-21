import { useLocalSearchParams } from 'expo-router';

import { AdminCampaigns } from '@/screens/manage/admin/campaigns';

/** `?id=`: the campaign beside the list on the desk (or `new`). */
export default function AdminCampaignsRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AdminCampaigns selected={id} />;
}
