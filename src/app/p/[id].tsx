import { useLocalSearchParams } from 'expo-router';

import { PlaceDetail } from '@/screens/place';

export default function PlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceDetail id={id} />;
}
