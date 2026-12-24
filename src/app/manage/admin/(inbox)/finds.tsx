import { Redirect, type Href } from 'expo-router';

/** Funde is a lane of the Eingang now; old links keep working. */
export default function AdminFindsRoute() {
  return <Redirect href={'/manage/admin/inbox?lane=find' as Href} />;
}
