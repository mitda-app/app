import { Redirect, type Href } from 'expo-router';

/** The old queue: its links and notices still point here. Everything it had is in the inbox now. */
export default function AdminQueueRoute() {
  return <Redirect href={'/manage/admin/inbox' as Href} />;
}
