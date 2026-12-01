import { useLocalSearchParams } from 'expo-router';

import { AdminEvent } from '@/screens/manage/admin/program/event';
import { AdminNewEvent } from '@/screens/manage/admin/quick-event';

/** `id` may be `new`: the quick form ("Event hinzufügen"), with `?start=<ms>` as the day it was added on. */
export default function AdminEventRoute() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  if (id === 'new') return <AdminNewEvent start={Number(start) || undefined} />;
  return <AdminEvent id={id} />;
}
