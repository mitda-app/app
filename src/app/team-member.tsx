import { t } from '@/i18n';
import { withManageTexts } from '@/i18n/manage-texts';
import { TeamMemberSheet } from '@/screens/manage/team-sheets';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('manage.team.title'));
}

export default withManageTexts(TeamMemberSheet);
