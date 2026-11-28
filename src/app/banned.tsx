// "Dein Konto ist gesperrt" (docs/tech/AUTH.md "Bans"): the account functions are off, the rest of the app works as
// signed out. SetupGate opens it once per app start while the account is banned; closing it is fine.
import * as Linking from 'expo-linking';

import { Button } from '@/components/button';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { t } from '@/i18n';
import { CONTACT } from '@/screens/site/shell';

export default function BannedRoute() {
  const close = useCloseSheet();
  return (
    <Sheet
      kind="moment"
      title={t('banned.title')}
      body={t('banned.body')}
      footnote={CONTACT}
      actions={
        <>
          <Button label={t('banned.ok')} onPress={close} />
          <Button variant="plain" tone="secondaryLabel" icon="mail" label={t('banned.contact')} onPress={() => Linking.openURL(`mailto:${CONTACT}`)} />
        </>
      }
    />
  );
}
