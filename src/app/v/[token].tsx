import { useLocalSearchParams } from 'expo-router';

import { VotePage } from '@/screens/vote';

export default function VoteRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <VotePage token={token} />;
}
