import { useLocalSearchParams } from 'expo-router';

import { FollowSheet } from '@/screens/crew';

export default function FollowRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FollowSheet eventId={id} />;
}
