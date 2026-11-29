// A full ban (docs/tech/SECURITY.md "Bans"): the only screen the app shows. SetupGate opens it while this device or the
// signed-in account is fully banned and closes it once the ban is lifted. No way out but writing to us.

import { ScreenMessage } from '@/components/screen-state';
import { useHeldOpen } from '@/components/setup-gate';
import { t } from '@/i18n';
import { CONTACT } from '@/screens/site/shell';
import { appMeta } from '@/utils/seo';
import { openUrl } from '@/utils/share';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('blocked.title'));
}

export default function BlockedRoute() {
  useHeldOpen();
  return (
    <ScreenMessage
      icon="shield"
      title={t('blocked.title')}
      body={t('blocked.body', { contact: CONTACT })}
      action={{ label: t('blocked.contact'), onPress: () => openUrl(`mailto:${CONTACT}`) }}
    />
  );
}
