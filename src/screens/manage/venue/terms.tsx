// The Partnerbedingungen an owner has yet to accept (docs/tech/LEGAL.md "Accepting the terms"): the card on "Heute" and its
// page while the notice period runs, and the gate in place of the tabs.
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { OPERATOR } from '@convex/lib/legalTexts';
import { appliesFrom, comma, longDate, WARN } from '@convex/lib/terms';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { TermsDates, TermsNew, TermsPoints, TermsWrite } from '@/components/terms-news';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';

import { Page, Submit } from '../page';

type Membership = FunctionReturnType<typeof api.manage.myOrganizers>['organizers'][number];
type Due = NonNullable<Membership['terms']>;

/** The address people reach us at, as on the legal pages. */
const CONTACT = OPERATOR.email;
const lang = () => (i18n.locale === 'en' ? 'en' : 'de');

/** An owner has the change in front of them: where no mail did, this starts the 30 days (convex/legal.ts `seen`). */
function useSeen(org: string, due: Due | null | undefined, owner: boolean) {
  const seen = useMutation(api.legal.seen);
  const version = owner && due && due.from === null ? due.version : null;
  useEffect(() => {
    if (version) seen({ organizerId: org as Id<'organizers'>, version }).catch(() => {});
  }, [org, version, seen]);
}

/** When it applies to this venue, and whether that is less than a week away (the reminder's words). */
function useWhen(due: Due) {
  const now = useNow();
  return { from: due.from ?? appliesFrom(due.version, now), last: !!due.from && due.from - now <= WARN };
}

/** "Heute": the change and from when it applies, for an owner, until they accept. */
export function TermsCard({ org, due }: { org: string; due: Due }) {
  const router = useRouter();
  const me = comma(useMe()?.name);
  const { from, last } = useWhen(due);
  useSeen(org, due, true);
  return (
    <Card>
      <View style={{ gap: space.xs }}>
        <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2}>
          {t(last ? 'manage.shell.terms.new.lastTitle' : 'manage.shell.terms.title', { me })}
        </ThemedText>
        <ThemedText>{t(`manage.shell.terms.new.${last ? 'cardLast' : 'card'}`, { date: longDate(from, lang()) })}</ThemedText>
      </View>
      <TermsNew label={t('manage.shell.terms.new.label')} changed={due[lang()]} />
      <Button label={t('manage.shell.terms.new.look')} onPress={() => router.push(`/manage/${org}/terms` as Href)} />
    </Card>
  );
}

/**
 * `owner`: may accept; anyone else is told to ask an owner. A venue that accepted an older version (`due.from` is not 0)
 * reads what changed and what stays, and while the notice period runs (`soon`) until when; a new one the whole gist.
 * Accepting updates `myOrganizers`: the gate gives way to the tabs.
 */
function Terms({ org, name, owner, due, soon, onDone }: { org: string; name: string; owner: boolean; due: Due; soon?: boolean; onDone?: () => void }) {
  const accept = useMutation(api.team.acceptTerms);
  const { busy, error, run } = useRun();
  const me = comma(useMe()?.name);
  const { from, last } = useWhen(due);
  const changed = due.from !== 0;
  const title = !owner ? 'waitingTitle' : !changed ? 'title' : !soon ? 'new.gateTitle' : last ? 'new.lastTitle' : 'title';
  const body = !changed ? (owner ? 'body' : 'waiting') : !owner ? 'new.waiting' : soon ? 'new.soon' : 'new.now';
  const page = '/legal/partners' as Href;
  return (
    // The page's gap reaches only its own children.
    <View style={{ gap: pageContent.gap }}>
      <View style={{ gap: space.sm }}>
        <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2}>
          {t(`manage.shell.terms.${title}`, { me })}
        </ThemedText>
        <ThemedText>{t(`manage.shell.terms.${body}`, { name })}</ThemedText>
      </View>
      {changed ? (
        <>
          <TermsNew label={t('manage.shell.terms.new.label')} changed={due[lang()]} href={page} />
          {/* With their sentences: "Kostenlos" alone would promise more than the terms do. */}
          <TermsPoints title={t('legal.stays')} lines={due.kept[lang()]} />
          {soon ? <TermsDates from={from} last={last} agree={t('manage.shell.terms.new.agree')} without={t('manage.shell.terms.new.without')} /> : null}
        </>
      ) : (
        <>
          {/* "Kurz gesagt" of the newest version, as on its page. */}
          <TermsPoints title={t('legal.gist')} lines={(lang() === 'en' ? due.gistEn : due.gistDe).split('\n')} />
          <Section>
            <ListRow icon="partnerTerms" title={t('manage.shell.terms.read')} href={page} />
          </Section>
        </>
      )}
      {owner ? (
        <Submit
          label={t('manage.shell.terms.accept')}
          busyLabel={t('manage.shell.terms.accepting')}
          busy={busy}
          error={error}
          onPress={async () => (await run(() => accept({ organizerId: org as Id<'organizers'>, version: due.version }), changed ? t('manage.shell.terms.new.thanks', { me }) : undefined, { hand: true })) && onDone?.()}>
          <LegalNote note="partnerTerms" />
        </Submit>
      ) : null}
      {/* The chat is behind the gate: whoever does not agree still has a way to us. */}
      {changed ? <TermsWrite email={CONTACT} more={soon ? t('manage.shell.terms.new.end') : undefined} /> : null}
    </View>
  );
}

/** In place of the venue's tabs until an owner accepts: a new venue at once, an existing one once the notice period is over. */
export function TermsGate(props: { org: string; name: string; owner: boolean; due: Due }) {
  return (
    <>
      {/* The venue's tabs own the header otherwise (as ManageError in ../layout.tsx). */}
      <Stack.Screen options={{ headerShown: true }} />
      <Page title={t('manage.shell.terms.page')}>
        <Terms {...props} />
      </Page>
    </>
  );
}

/** /manage/[org]/terms: changed terms during the notice period, from the card on "Heute", the push and the mail. `ready`: it is known who is looking. */
export function ManageTerms({ org, ready, membership }: { org: string; ready: boolean; membership?: Membership }) {
  const router = useRouter();
  const due = membership?.terms;
  const owner = membership?.role === 'owner';
  useSeen(org, due, owner);
  const back = () => router.dismissTo(`/manage/${org}` as Href);
  return (
    <Page title={t('manage.shell.terms.page')}>
      {!ready ? null : membership && due ? (
        <Terms org={org} name={membership.name} owner={owner} due={due} soon onDone={back} />
      ) : (
        <Message icon="treasure-map" title={t('manage.shell.terms.new.none')} body={t('manage.shell.terms.new.noneBody')} action={{ label: t('common.goBack'), onPress: back }} />
      )}
    </Page>
  );
}
