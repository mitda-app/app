import { ManageSeriesList } from '@/screens/manage/content/series';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageSeriesListRoute() {
  const org = useOrg();
  return <ManageSeriesList org={org} />;
}
