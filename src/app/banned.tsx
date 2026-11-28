// "Dein Konto ist gesperrt" (docs/tech/AUTH.md "Bans"). SetupGate opens it while the account is banned and closes it
// once the ban is lifted or the person signs out.
import { useAuthActions } from '@convex-dev/auth/react';
import * as Linking from 'expo-linking';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { t } from '@/i18n';
import { CONTACT } from '@/screens/site/shell';
import { haptic } from '@/utils/haptics';
import { forgetPushToken } from '@/utils/push';

export default function BannedRoute() {
  const { signOut } = useAuthActions();
  return (
    <Sheet
      kind="moment"
      title={t('banned.title')}
      body={t('banned.body')}
      footnote={CONTACT}
      actions={
        <>
          <Button icon="mail" label={t('banned.contact')} onPress={() => Linking.openURL(`mailto:${CONTACT}`)} />
          <Button
            variant="plain"
            tone="secondaryLabel"
            label={t('banned.signOut')}
            onPress={async () => {
              haptic.tap();
              // Best effort: the token goes first, as in account/edit.tsx SignOut.
              await forgetPushToken().catch(() => {});
              await signOut();
            }}
          />
        </>
      }
    />
  );
}
