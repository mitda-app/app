// The venue area waits here until an owner accepts the current Partnerbedingungen (docs/tech/LEGAL.md "Accepting the terms").
import { useMutation } from 'convex/react';
import { Stack, type Href } from 'expo-router';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ListRow, Section } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { pageContent } from '@/components/page';
import { Message, VisibleCenter } from '@/components/screen-state';
import type { icons } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

import { Page, Submit } from '../page';

// The gist of the Partnerbedingungen, in their order of interest to a venue (texts: manage.shell.terms.points).
const POINTS: { key: string; icon: keyof typeof icons }[] = [
  { key: 'free', icon: 'costs' },
  { key: 'seen', icon: 'explore' },
  { key: 'control', icon: 'image' },
  { key: 'true', icon: 'check' },
  { key: 'data', icon: 'shield' },
];

/** `owner`: may accept; anyone else is told to ask an owner. Accepting updates `myOrganizers`, and the tabs take over. */
export function TermsGate({ org, name, owner }: { org: string; name: string; owner: boolean }) {
  const accept = useMutation(api.team.acceptTerms);
  const { busy, error, run } = useRun();
  return (
    <>
      {/* The venue's tabs own the header otherwise (as ManageError in ../layout.tsx). */}
      <Stack.Screen options={{ headerShown: true }} />
      <Page title={t('manage.shell.terms.page')}>
        {/* No tab bar here: centred in the room below the bar. */}
        <VisibleCenter tabBar={false}>
          {/* The page's gap reaches only its own children. */}
          <View style={{ gap: pageContent.gap }}>
            <Message icon="treasure-map" title={t('manage.shell.terms.title')} body={t(owner ? 'manage.shell.terms.body' : 'manage.shell.terms.waiting', { name })} />
            <Section>
              {POINTS.map((p) => (
                <ListRow key={p.key} icon={p.icon} title={t(`manage.shell.terms.points.${p.key}.title`)} subtitle={t(`manage.shell.terms.points.${p.key}.text`)} />
              ))}
              <ListRow icon="partnerTerms" title={t('manage.shell.terms.read')} href={'/legal/partners' as Href} />
            </Section>
            {owner ? (
              <Submit
                label={t('manage.shell.terms.accept')}
                busyLabel={t('manage.shell.terms.accepting')}
                busy={busy}
                error={error}
                onPress={() => run(() => accept({ organizerId: org as Id<'organizers'> }))}>
                <LegalNote note="partnerTerms" />
              </Submit>
            ) : null}
          </View>
        </VisibleCenter>
      </Page>
    </>
  );
}
