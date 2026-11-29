import { useMutation } from 'convex/react';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Field, Section } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { copyLink, publicUrl } from '@/utils/share';

import { Actions } from '../../page';
import { DetailTitle, Submit, type PaneProps } from '../panes';

const padded = { padding: space.lg } as const;

/** "Neues Venue": the form, then the owner invite link to hand over on the spot. */
export function CreateVenue({ swap }: Pick<PaneProps, 'swap'>) {
  const toast = useToast();
  const shareLink = useShareLink();
  const createOrganizer = useMutation(api.adminContent.createOrganizer);
  const { slug } = useCity();
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contact, setContact] = useState('');
  const { busy, error, run } = useRun();
  const [created, setCreated] = useState<{ organizerId: string; inviteToken: string }>();

  const submit = () => run(async () => setCreated(await createOrganizer({ name, contactName, contact, citySlug: slug })));

  if (created) {
    const path = `/invite/${created.inviteToken}`;
    return (
      <>
        <View style={{ gap: space.sm }}>
          <DetailTitle>{t('manage.admin.venueCreated', { name })}</DetailTitle>
          <ThemedText tone="secondaryLabel">{t('manage.admin.inviteHint')}</ThemedText>
        </View>
        <Section title={t('manage.admin.inviteLink')} footer={t('manage.admin.inviteExpires')}>
          <View style={padded}>
            <ThemedText selectable>{publicUrl(path)}</ThemedText>
          </View>
          <Actions style={padded}>
            <Button
              icon="share"
              label={t('manage.admin.share')}
              style={{ flexGrow: 1 }}
              onPress={() => shareLink(path, t('manage.admin.inviteShare', { name }), t('manage.admin.copied'))}
            />
            <Button
              variant="tonal"
              icon="copy"
              label={t('manage.admin.copy')}
              style={{ flexGrow: 1 }}
              onPress={async () => {
                await copyLink(path);
                toast.show(t('manage.admin.copied'));
              }}
            />
          </Actions>
        </Section>
        <Button variant="tonal" icon="store" label={t('manage.admin.toVenue')} onPress={() => swap(created.organizerId)} />
      </>
    );
  }
  return (
    <>
      <Section footer={t('manage.admin.newVenueHint')}>
        <Field label={t('manage.admin.venueName')} value={name} onChangeText={setName} maxLength={80} />
        <Field label={t('manage.admin.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} />
        <Field label={t('manage.admin.contact')} hint={t('manage.admin.contactHint')} value={contact} onChangeText={setContact} autoCapitalize="none" maxLength={120} />
      </Section>
      <Submit label={t('manage.admin.createVenue')} onPress={submit} busy={busy} error={error} />
    </>
  );
}
