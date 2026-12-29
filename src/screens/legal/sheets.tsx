// What the legal texts promise, as sheets (docs/tech/LEGAL.md): consent to changed Nutzungsbedingungen and "Meine Daten".
import { useMutation, useQuery } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import { appliesFrom, asParty, comma, FIRST, longDate, termsDue, termsFrom, WARN } from '@convex/lib/terms';
import { MIN } from '@convex/lib/time';
import { LiveBlob } from '@/components/blob';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { pageContent } from '@/components/page';
import { useHeldOpen } from '@/components/setup-gate';
import { Sheet, useGoBack } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { TermsDates, TermsNew, TermsPoints } from '@/components/terms-news';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useToast } from '@/components/toast';
import { iconSize, space } from '@/constants/theme';
import { useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { openedBefore } from '@/hooks/use-seen';
import { appLang, t } from '@/i18n';
import { store } from '@/utils/guest';
import { ignoredBefore } from '@/utils/learn';
import { errorCode, errorText } from '@/utils/manage-error';
import { saveFile } from '@/utils/save-file';

const ASKED = 'mitda.termsAsked';

/**
 * The newest Nutzungsbedingungen while the signed-in account has yet to agree to them, else null. `from`: when its
 * notice period ends, null = it runs from the moment it sees them. Never for guests or banned accounts.
 */
export function useTermsDue() {
  const me = useMe();
  const asked = !!me && !me.bannedAt && !!me.setupDoneAt;
  const newest = useQuery(api.legal.newest, asked ? { doc: 'terms' } : 'skip');
  return asked && newest && termsDue(me, newest.version) ? { ...newest, from: termsFrom(asParty(me)) } : null;
}

// Where the gate lets go on: reading the texts, the ways out, signing in, what other screens hold open, a team's own
// work, a deal already secured, and pages that work without an account anyway.
const OPEN = /^\/(terms-due|legal|my-data|sign-out|delete-account|confirm|blocked|banned|setup|nudge|welcome|start|auth|manage|redeem|v|g|get|hello|about|partners|for-places|for-organizers|for-brands|help|press|changelog|claim|waitlist|mail-off)(\/|$)/;

/**
 * Changed Nutzungsbedingungen (docs/tech/LEGAL.md "Consent to changed terms"). While the notice period runs it opens the
 * sheet on the feed, once per device and again in the last week; never over a deal at the door or a round. Once it is
 * over it holds /terms-due open until they agree or sign out; the server refuses the account's changes either way.
 * Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`), inside the auth provider.
 * @not Anywhere else: the way back to the sheet is Konto's row.
 */
export function TermsAsk() {
  const me = useMe();
  const due = useTermsDue();
  const now = useNow(MIN, !!due);
  const path = usePathname();
  const router = useRouter();
  const newest = useQuery(api.legal.newest, me ? { doc: 'terms' } : 'skip');
  const version = due?.version;
  const gate = !me?.isAdmin && due?.from != null && due.from <= now;
  const last = due?.from != null && due.from - now <= WARN;
  useEffect(() => {
    if (gate) {
      if (!OPEN.test(path)) router.push('/terms-due' as Href);
      return;
    }
    if (path === '/terms-due') {
      if (me === undefined || (me && newest === undefined)) return; // not known yet
      // Agreed or signed out. Opened by its address there is nothing under it.
      if (router.canGoBack()) router.back();
      else router.replace('/' as Href);
      return;
    }
    const ask = version && `${version}${last ? ':last' : ''}`;
    if (!ask || path !== '/' || store.get(ASKED) === ask) return;
    store.set(ASKED, ask);
    router.push('/terms-update' as Href);
  }, [gate, last, version, me, newest, path, router]);
  return null;
}


/** "Zustimmen" to the newest version, on the sheet and at the gate; `newest`: told since the version they agreed to. */
function useAccept() {
  const accept = useMutation(api.users.acceptTerms);
  const me = useMe();
  // Asked for by itself: the sheet can be the first thing on screen, before the account is known.
  const newest = useQuery(api.legal.newest, me === undefined ? 'skip' : { doc: 'terms', since: me ? (me.terms?.version ?? FIRST.version) : undefined });
  const { busy, error, run } = useRun();
  const name = comma(me?.name);
  return {
    newest,
    name,
    error,
    button: { label: t('privacy.terms.accept'), busy, disabled: !newest },
    agree: () => run(() => accept({ version: newest!.version }), t('privacy.terms.done', { name }), { hand: true }),
  };
}

/** The notice (docs/tech/LEGAL.md "The notices"): what is new, what stays, until when and what happens otherwise, one button. In the last week it says so. */
export function TermsSheet() {
  const close = useGoBack();
  const due = useTermsDue();
  const now = useNow();
  const { newest, name, error, button, agree } = useAccept();
  const seen = useMutation(api.legal.seenByMe);
  // Read here first: the 30 days start now (convex/legal.ts).
  const fresh = due && due.from === null ? due.version : null;
  useEffect(() => {
    if (fresh) seen({ version: fresh }).catch(() => {});
  }, [fresh, seen]);
  // The yes empties `due` and `newest` while the sheet is still on its way out: it keeps what it showed.
  const [held, setHeld] = useState<{ news: NonNullable<typeof newest>; from: number | null }>();
  if (due && newest && (held?.news !== newest || held.from !== due.from)) setHeld({ news: newest, from: due.from });
  const news = held?.news ?? newest;
  const from = news && (held?.from ?? appliesFrom(news.version, now));
  const last = held?.from != null && held.from - now <= WARN;
  return (
    <Sheet
      title={t(last ? 'privacy.terms.lastTitle' : 'privacy.terms.title', { name })}
      body={last ? t('privacy.terms.lastBody', { date: longDate(held.from!, appLang()) }) : t('privacy.terms.body')}
      status={{ text: error, error: true }}
      actions={
        <>
          <Button {...button} onPress={async () => (await agree()) && close()} />
          <LegalNote note="userTerms" />
        </>
      }>
      {news && from ? (
        <>
          <TermsNew label={t('privacy.terms.new')} changed={news[appLang()]} href={'/legal/terms' as Href} />
          <TermsPoints title={t('legal.stays')} lines={news.kept[appLang()]} titles />
          <TermsDates from={from} last={last} agree={t('privacy.terms.agree')} without={t('privacy.terms.without')} />
        </>
      ) : null}
    </Sheet>
  );
}

/** /terms-due: the notice period is over without a yes, so the account pauses. Agree, or one of the ways out; `TermsAsk` holds it open and closes it. */
export function TermsDueScreen() {
  useHeldOpen();
  const { newest, name, error, button, agree } = useAccept();
  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[pageContent, { flexGrow: 1, justifyContent: 'center' }]}>
          <View style={{ alignItems: 'center', gap: space.sm }}>
            {/* Calm, never sad: he keeps the seat, he does not reproach. */}
            <LiveBlob size={iconSize.illustration} friend="teal" />
            <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={1} style={{ textAlign: 'center' }}>
              {t('privacy.terms.dueTitle', { name })}
            </ThemedText>
            <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
              {t('privacy.terms.dueBody')}
            </ThemedText>
          </View>
          {newest ? <TermsNew label={t('privacy.terms.new')} changed={newest[appLang()]} href={'/legal/terms' as Href} /> : null}
          <View style={{ gap: space.sm }}>
            <StatusLine text={error} error />
            <Button {...button} onPress={() => void agree()} />
            <LegalNote note="userTerms" />
          </View>
          <Section tiles title={t('privacy.terms.dueWays')} footer={t('privacy.terms.dueHint')}>
            <ListRow icon="signOut" title={t('privacy.terms.dueGuest')} subtitle={t('privacy.terms.dueGuestHint')} href={'/sign-out' as Href} />
            <ListRow icon="file" title={t('privacy.data.row')} subtitle={t('privacy.data.rowHint')} href={'/my-data' as Href} />
            <ListRow icon="trash" title={t('account.delete')} href={'/delete-account' as Href} />
          </Section>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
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
    const done = await run(async () => saveFile(t('privacy.data.file'), await exportData({ device: { opened: [...openedBefore], shown: { ...ignoredBefore } } }), 'json'));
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
