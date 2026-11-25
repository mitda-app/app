import { useLocalSearchParams } from 'expo-router';

import { EventDetail } from '@/screens/event';

export default function EventRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EventDetail id={id} />;
}
