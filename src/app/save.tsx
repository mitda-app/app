import { useLocalSearchParams } from 'expo-router';

import { SaveSheet } from '@/screens/list';

export default function SaveRoute() {
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  return <SaveSheet kind={kind === 'place' ? 'place' : 'event'} id={id} />;
}
