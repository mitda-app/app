import { withManageTexts } from '@/i18n/manage-texts';
import { ChatSheet } from '@/screens/manage/admin/chat-sheet';

// A dashboard surface: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

export default withManageTexts(ChatSheet);
