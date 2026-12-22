// The Partnerbedingungen an owner has yet to accept (docs/tech/LEGAL.md "Accepting the terms"): the card on "Heute" and its
// page while the notice period runs, and the gate in place of the tabs.
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { pointsOf } from '@convex/lib/legalGist';
import { OPERATOR } from '@convex/lib/legalTexts';
import { appliesFrom, longDate } from '@convex/lib/terms';
import { ListRow, Section } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { pageContent } from '@/components/page';
import { Message, VisibleCenter } from '@/components/screen-state';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';

import { InfoCard, Page, Submit } from '../page';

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

/** "Heute": the change and from when it applies, for an owner, until they accept. */
export function TermsCard({ org, due }: { org: string; due: Due }) {
  const router = useRouter();
  const now = useNow();
  useSeen(org, due, true);
  return (
    <InfoCard
      icon="partnerTerms"
      title={t('manage.shell.terms.new.card', { date: longDate(due.from ?? appliesFrom(due.version, now), lang()) })}
      body={due[lang()]}
      action={{ label: t('manage.shell.terms.new.look'), onPress: () => router.push(`/manage/${org}/terms` as Href) }}
    />
  );
}

/**
 * `owner`: may accept; anyone else is told to ask an owner. A venue that accepted an older version (`due.from` is not 0)
 * reads what changed, and while the notice period runs (`soon`) from when. Accepting updates `myOrganizers`: the gate
 * gives way to the tabs.
 */
function Terms({ org, name, owner, due, soon, onDone }: { org: string; name: string; owner: boolean; due: Due; soon?: boolean; onDone?: () => void }) {
  const accept = useMutation(api.team.acceptTerms);
  const { busy, error, run } = useRun();
  const now = useNow();
  const changed = due.from !== 0;
  const text = changed
    ? {
        title: t('manage.shell.terms.new.title'),
        body: t(`manage.shell.terms.new.${soon ? 'soon' : owner ? 'now' : 'waiting'}`, { name, changed: due[lang()], date: longDate(due.from ?? appliesFrom(due.version, now), lang()) }),
      }
    : { title: t('manage.shell.terms.title'), body: t(owner ? 'manage.shell.terms.body' : 'manage.shell.terms.waiting', { name }) };
  return (
    // The page's gap reaches only its own children.
    <View style={{ gap: pageContent.gap }}>
      <Message icon="treasure-map" title={text.title} body={text.body} />
      <Section>
        {/* "Kurz gesagt" of the newest version, as on its page. */}
        {(changed ? [] : pointsOf(lang() === 'en' ? due.gistEn : due.gistDe)).map((p) => (
          <ListRow key={p.title} icon="checked" title={p.title} subtitle={p.text} />
        ))}
        <ListRow icon="partnerTerms" title={t('manage.shell.terms.read')} subtitle={changed && due.sections.length ? t('legal.changed', { sections: due.sections.join(', ') }) : undefined} href={'/legal/partners' as Href} />
        {/* The chat is behind the gate: whoever does not agree still has a way to us. */}
        {changed ? <ListRow icon="mail" title={t('manage.shell.terms.new.write')} subtitle={CONTACT} href={`mailto:${CONTACT}` as Href} accessory="external" /> : null}
      </Section>
      {owner ? (
        <Submit
          label={t('manage.shell.terms.accept')}
          busyLabel={t('manage.shell.terms.accepting')}
          busy={busy}
          error={error}
          onPress={async () => (await run(() => accept({ organizerId: org as Id<'organizers'>, version: due.version }), changed ? t('manage.shell.terms.new.thanks') : undefined)) && onDone?.()}>
          <LegalNote note="partnerTerms" />
        </Submit>
      ) : null}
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
        {/* No tab bar here: centred in the room below the bar. */}
        <VisibleCenter tabBar={false}>
          <Terms {...props} />
        </VisibleCenter>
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
