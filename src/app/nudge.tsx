import { useLocalSearchParams } from 'expo-router';

import { Nudge } from '@/screens/nudge';
import { NUDGE_TRIGGERS, type NudgeTrigger } from '@/utils/nudge';

export default function NudgeRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <Nudge from={NUDGE_TRIGGERS.find((trigger) => trigger === from) ?? ('vote' satisfies NudgeTrigger)} />;
}
