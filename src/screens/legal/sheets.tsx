// What the legal texts promise, as sheets (docs/tech/LEGAL.md): consent to changed Nutzungsbedingungen and "Meine Daten".
import { useMutation, useQuery } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { termsDue } from '@convex/lib/terms';
import { Button } from '@/components/button';
import { LegalNote } from '@/components/legal';
import { Sheet, useGoBack } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { useMe } from '@/hooks/use-me';
import { useRun } from '@/hooks/use-run';
import { openedBefore } from '@/hooks/use-seen';
import { i18n, t } from '@/i18n';
import { store } from '@/utils/guest';
import { ignoredBefore } from '@/utils/learn';
import { errorCode, errorText } from '@/utils/manage-error';
import { saveJson } from '@/utils/save-json';

const ASKED = 'mitda.termsAsked';

/** The newest Nutzungsbedingungen while the signed-in account has yet to agree to them, else null. Never for guests or banned accounts. */
export function useTermsDue() {
  const me = useMe();
  const asked = !!me && !me.bannedAt && !!me.setupDoneAt;
  const newest = useQuery(api.legal.newest, asked ? { doc: 'terms' } : 'skip');
  return asked && newest && termsDue(me, newest.version) ? newest : null;
}

/**
 * Opens the consent sheet once per version on this device, on the feed only: never over a deal at the door or a
 * round. Closing it without agreeing is fine (terms § 13: the old version keeps applying); Konto then keeps a row.
 * Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`), inside the auth provider.
 * @not Anywhere else: the way back to the sheet is Konto's row.
 */
export function TermsAsk() {
  const due = useTermsDue()?.version;
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!due || path !== '/' || store.get(ASKED) === due) return;
    store.set(ASKED, due);
    router.push('/terms-update' as Href);
  }, [due, path, router]);
  return null;
}

/** "Neue Nutzungsbedingungen": what changed in one line, the text one tap away, one button to agree. */
export function TermsSheet() {
  const close = useGoBack();
  const accept = useMutation(api.users.acceptTerms);
  // Asked for by itself: the sheet can be the first thing on screen, before the account is known.
  const newest = useQuery(api.legal.newest, { doc: 'terms' });
  const { busy, error, run } = useRun();
  return (
    <Sheet
      title={t('privacy.terms.title')}
      body={t('privacy.terms.body', { changed: newest?.[i18n.locale === 'en' ? 'en' : 'de'] ?? '' })}
      status={{ text: error, error: true }}
      actions={
        <>
          <Button label={t('privacy.terms.accept')} busy={busy} disabled={!newest} onPress={async () => (await run(() => accept({ version: newest!.version }), t('privacy.terms.done'))) && close()} />
          <LegalNote note="userTerms" />
        </>
      }
    />
  );
}

/** "Meine Daten" (GDPR Art. 15 and 20): the account's data as one JSON file, into the share sheet or the downloads. */
export function MyDataSheet() {
  const close = useGoBack();
  const toast = useToast();
  const exportData = useMutation(api.users.exportData);
  const { busy, error, run } = useRun((e) => (errorCode(e) === 'rate limited' ? t('privacy.data.limit') : errorText(e)));
  const get = async () => {
    // What this phone keeps for the ranking goes along, so the file names it too; the server stores none of it.
    const done = await run(async () => saveJson(t('privacy.data.file'), await exportData({ device: { opened: [...openedBefore], shown: { ...ignoredBefore } } })));
    if (!done) return;
    // The share sheet was the feedback; a download says where it went.
    if (process.env.EXPO_OS === 'web') toast.show(t('privacy.data.saved'));
    close();
  };
  return (
    <Sheet
      title={t('privacy.data.title')}
      body={t('privacy.data.body')}
      status={{ text: error, error: true }}
      actions={<Button icon="file" label={t('privacy.data.get')} busy={busy} onPress={get} />}
    />
  );
}
