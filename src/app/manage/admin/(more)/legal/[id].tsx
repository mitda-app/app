import { useLocalSearchParams } from 'expo-router';

import { AdminLegal } from '@/screens/manage/admin/legal';

/** `id`: the text (lib/terms.ts LEGAL_DOCS). */
export default function AdminLegalTextRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdminLegal selected={id} />;
}
