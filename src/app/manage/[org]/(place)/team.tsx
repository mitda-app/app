import { useLocalSearchParams } from 'expo-router';

import { ManageTeam } from '@/screens/manage/team';

export default function ManageTeamRoute() {
  const { org } = useLocalSearchParams<{ org: string }>();
  return <ManageTeam org={org} />;
}
