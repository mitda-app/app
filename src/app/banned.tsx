// "Dein Konto ist gesperrt" (docs/tech/AUTH.md "Bans"): the account functions are off, the rest of the app works as
// signed out. SetupGate opens it once per app start while the account is banned; closing it is fine.

import { Button } from '@/components/button';
import { Sheet, useGoBack } from '@/components/sheet';
import { t } from '@/i18n';
import { CONTACT } from '@/screens/site/shell';
import { appMeta } from '@/utils/seo';
import { openUrl } from '@/utils/share';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('banned.title'));
}

export default function BannedRoute() {
  const close = useGoBack();
  return (
    <Sheet
      kind="moment"
      title={t('banned.title')}
      body={t('banned.body')}
      actions={
        <>
          <Button label={t('common.close')} onPress={close} />
          {/* The address is the label: shown once, and one tap writes to it. */}
          <Button variant="plain" tone="secondaryLabel" icon="mail" label={CONTACT} onPress={() => openUrl(`mailto:${CONTACT}`)} />
        </>
      }
    />
  );
}
