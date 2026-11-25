import { useLocalSearchParams } from 'expo-router';

import { ShareSheet } from '@/screens/share';

export default function ShareRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <ShareSheet token={token} />;
}
