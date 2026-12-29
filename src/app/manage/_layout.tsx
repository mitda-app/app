import { withManageTexts } from '@/i18n/manage-texts';
import { ManageLayout, ManageWaiting } from '@/screens/manage/layout';

export { ManageError as ErrorBoundary } from '@/screens/manage/layout';

export default withManageTexts(ManageLayout, <ManageWaiting />);
