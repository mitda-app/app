import { useOrg, useVenue } from '@/screens/manage/venue/shell';
import { ManageTerms } from '@/screens/manage/venue/terms';

export default function ManageTermsRoute() {
  const org = useOrg();
  const { mine, membership } = useVenue(org);
  return <ManageTerms org={org} ready={!!mine} membership={membership} />;
}
