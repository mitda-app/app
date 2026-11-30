import { useLocalSearchParams } from 'expo-router';

import { AdminProgram } from '@/screens/manage/admin/program';

const VIEWS = ['events', 'series', 'deals', 'places'] as const;

/** `?view=`: what the page lists (default: events). `?id=`: the pick beside the list on the desk. `?day=YYYY-MM-DD`: the week opens on that day. */
export default function AdminProgramRoute() {
  const { view, id, day } = useLocalSearchParams<{ view?: string; id?: string; day?: string }>();
  return <AdminProgram view={VIEWS.find((v) => v === view)} selected={id} day={day} />;
}
