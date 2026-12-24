import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

import { AdminToday } from '@/screens/manage/admin/today';

/** The admin area opens on Heute. The Eingang had this address before: a push or link with its filter goes on to it. */
export default function AdminTodayRoute() {
  const { venue, lane } = useLocalSearchParams<{ venue?: string; lane?: string }>();
  if (venue || lane) return <Redirect href={`/manage/admin/inbox?${venue ? `venue=${venue}` : `lane=${lane}`}` as Href} />;
  return <AdminToday />;
}
