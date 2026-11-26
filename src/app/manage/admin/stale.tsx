import { Redirect } from 'expo-router';

/** The stale list is the "stale" filter of Inhalte now; old links keep working. */
export default function AdminStaleRoute() {
  return <Redirect href="/manage/admin/content?filter=stale" />;
}
