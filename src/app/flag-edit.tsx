import { useLocalSearchParams } from 'expo-router';

import { withManageTexts } from '@/i18n/manage-texts';
import { FlagEditor } from '@/screens/manage/admin/flags/edit';

// A dashboard surface: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

/** One Schalter's editor (`editHref` in src/screens/manage/admin/flags): a modal page in the app, the house dialog on the web. */
export default withManageTexts(function FlagEditRoute() {
  const { key, plan, undo } = useLocalSearchParams<{ key: string; plan?: string; undo?: string }>();
  return <FlagEditor flagKey={key} plan={plan === '1'} undo={undo} />;
});
