// A full ban (docs/tech/SECURITY.md "Bans"): the only screen the app shows. SetupGate opens it while this device or the
// signed-in account is fully banned and closes it once the ban is lifted. No way out but writing to us.
import * as Linking from 'expo-linking';

import { ScreenMessage } from '@/components/screen-state';
import { t } from '@/i18n';
import { CONTACT } from '@/screens/site/shell';

export default function BlockedRoute() {
  return (
    <ScreenMessage
      icon="shield"
      title={t('blocked.title')}
      body={t('blocked.body', { contact: CONTACT })}
      action={{ label: t('blocked.contact'), onPress: () => Linking.openURL(`mailto:${CONTACT}`) }}
    />
  );
}
