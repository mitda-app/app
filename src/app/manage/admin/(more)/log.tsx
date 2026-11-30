import { useLocalSearchParams } from 'expo-router';

import { AdminLog } from '@/screens/manage/admin/log';

export default function AdminLogRoute() {
  const { target, organizer } = useLocalSearchParams<{ target?: string; organizer?: string }>();
  return <AdminLog target={target} organizer={organizer} />;
}
