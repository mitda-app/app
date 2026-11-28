import { useLocalSearchParams } from 'expo-router';

import { AGE_FROM, AgeSheet, type AgeFrom } from '@/screens/age';

export default function AgeRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <AgeSheet from={AGE_FROM.find((f) => f === from) ?? ('general' satisfies AgeFrom)} />;
}
