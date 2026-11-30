import { Redirect, type Href } from 'expo-router';

/** The stale list is the places view of Programm now; old links keep working. */
export default function AdminStaleRoute() {
  return <Redirect href={'/manage/admin/program?view=places' as Href} />;
}
