import { useLocalSearchParams } from 'expo-router';

import { ManageDeal } from '@/screens/manage/content/deal';
import { useOrg } from '@/screens/manage/venue/shell';

export default function ManageDealNewRoute() {
  const org = useOrg();
  // `tip`: opened by a deal tip, with its day, times and group size (src/screens/manage/suggest/tip.tsx `tipHref`).
  const { from, form, preset, tip, place, day, start, end, size } = useLocalSearchParams<Record<string, string | undefined>>();
  const filled = tip && place && start && end ? { deal: tip, placeId: place, preset, weekday: Number(day), start, end, size: Number(size) } : undefined;
  return <ManageDeal org={org} from={from} tonight={preset === 'tonight'} tip={filled} guided={!from && !preset && !tip && !form} />;
}
