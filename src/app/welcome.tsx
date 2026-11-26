import { useLocalSearchParams } from 'expo-router';

import { Welcome } from '@/screens/welcome';

export default function WelcomeRoute() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  return <Welcome emailOpen={email === '1'} />;
}
