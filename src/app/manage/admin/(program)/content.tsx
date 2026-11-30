import { Redirect, type Href } from 'expo-router';

/** Inhalte is Programm now; old links keep working. */
export default function AdminContentRoute() {
  return <Redirect href={'/manage/admin/program' as Href} />;
}
