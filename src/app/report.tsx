import { useLocalSearchParams } from 'expo-router';

import { ReportSheet } from '@/components/report-sheet';

export default function ReportRoute() {
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  return <ReportSheet kind={kind === 'place' ? 'place' : 'event'} id={id} />;
}
