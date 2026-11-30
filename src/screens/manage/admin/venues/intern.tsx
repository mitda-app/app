// "Intern" on a venue's page: what only we see and set. Every control saves on its own (the fact contract's rule 2).
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { Actions, SegmentedRow, Submit } from '../../page';
import { useRowAction } from '../actions';
import { dots } from '../panes';

type Venue = NonNullable<FunctionReturnType<typeof api.adminContent.venue>>;
type Level = Venue['trust'];

const LEVELS = (['new', 'trusted', 'partner'] as const).map((value) => ({ value, label: t(`manage.venues.level.${value}`) }));
const padded = { padding: space.lg } as const;

/** The three levels as one choice; each change is asked first and the venue hears of it (admin.setTrust). */
function Trust({ v }: { v: Venue }) {
  const act = useRowAction();
  const setTrust = useMutation(api.admin.setTrust);
  // Partner is only ever set by hand: partner without a set level is the house venue (the query has no isHouse).
  const house = v.trust === 'partner' && !v.trustSet;
  const mode = v.trustSet
    ? t('manage.venues.trust.manual')
    : v.approvedCount >= v.trustAfter
      ? t('manage.venues.trust.autoReached', { total: v.trustAfter })
      : t('manage.venues.trust.auto', { done: v.approvedCount, total: v.trustAfter });
  const ask = (trust: Level | null) =>
    confirm({
      title: trust ? t('manage.venues.trust.confirm', { name: v.name, level: t(`manage.venues.level.${trust}`) }) : t('manage.venues.trust.confirmReset', { name: v.name }),
      body: t('manage.venues.trust.confirmBody'),
      action: t('manage.venues.trust.action'),
      destructive: false,
      onConfirm: () => void act(() => setTrust({ organizerId: v._id, trust }), t('manage.venues.trust.done')),
    });
  if (house) {
    return (
      <Section title={t('manage.venues.trust.title')} footer={t('manage.venues.trust.house')}>
        <ListRow icon="shield" title={t('manage.venues.level.partner')} />
      </Section>
    );
  }
  return (
    <Section title={t('manage.venues.trust.title')} footer={`${t(`manage.venues.trust.what.${v.trust}`)} ${mode}`}>
      <SegmentedRow options={LEVELS} value={v.trust} onChange={ask} />
      {v.trustSet ? (
        <Appear>
          <Actions style={padded}>
            <Button variant="plain" icon="repeat" label={t('manage.venues.trust.reset')} onPress={() => ask(null)} />
          </Actions>
        </Appear>
      ) : null}
    </Section>
  );
}

/** One stored text with its own save: the button comes when the text differs from what is stored, and sends only this one. */
function Saved({ stored, save, ...field }: { stored: string; save: (text: string) => Promise<unknown> } & Omit<ComponentProps<typeof Field>, 'value' | 'onChangeText'>) {
  const [text, setText] = useState(stored);
  const { busy, error, run } = useRun();
  return (
    <View>
      <Field {...field} value={text} onChangeText={setText} />
      {text.trim() !== stored.trim() ? (
        <Appear style={padded}>
          <Submit variant="tonal" label={t('manage.shell.save')} busy={busy} error={error} onPress={() => run(() => save(text), t('manage.admin.saved'))} />
        </Appear>
      ) : null}
    </View>
  );
}

/** Trust, the internal note, name and contact, the team, the history, suspend. */
export function Intern({ v }: { v: Venue }) {
  const router = useRouter();
  const act = useRowAction();
  const update = useMutation(api.adminContent.updateOrganizer);
  const setStatus = useMutation(api.admin.setOrganizerStatus);
  const go = (path: string) => () => router.push(path as Href);
  const suspended = v.status === 'suspended';

  return (
    <>
      <Trust v={v} />
      <Section title={t('manage.venues.noteTitle')}>
        <Saved label={t('manage.admin.note')} hint={t('manage.admin.noteHint')} stored={v.note ?? ''} save={(note) => update({ organizerId: v._id, note })} multiline maxLength={1000} />
      </Section>
      <Section title={t('manage.venues.contactTitle')}>
        <Saved label={t('manage.admin.venueName')} stored={v.name} save={(name) => update({ organizerId: v._id, name })} maxLength={80} />
        <Saved label={t('manage.admin.contactName')} stored={v.contactName} save={(contactName) => update({ organizerId: v._id, contactName })} maxLength={80} />
        <Saved label={t('manage.admin.contact')} stored={v.contact} save={(contact) => update({ organizerId: v._id, contact })} autoCapitalize="none" maxLength={120} />
      </Section>
      <Section title={t('manage.venues.teamTitle')}>
        {v.members.length === 0 ? <Message icon="group" title={t('manage.admin.noMembers')} body={t('manage.admin.noMembersHint')} /> : null}
        {v.members.map((m) => (
          <ListRow
            key={m.membershipId}
            icon="person"
            title={m.name ?? t('manage.admin.unknown')}
            subtitle={dots(t(`manage.team.role.${m.role}`, { defaultValue: m.role }), t(m.hasEmail ? 'manage.venues.email' : 'manage.venues.appOnly'))}
          />
        ))}
        <ListRow icon="group" title={t('manage.shell.team')} onPress={go(`/manage/${v._id}/team`)} />
      </Section>
      <Section>
        {/* The venue's whole trail (its items too), not only the rows about the venue itself. */}
        <ListRow icon="history" title={t('manage.venues.history')} onPress={go(`/manage/admin/log?organizer=${v._id}`)} />
        <Swap id={v.status} style={padded}>
          {suspended ? (
            <Button
              variant="tonal"
              label={t('manage.admin.reactivate')}
              onPress={() =>
                confirm({
                  title: t('manage.venues.reactivateConfirm', { name: v.name }),
                  body: t('manage.venues.reactivateBody'),
                  action: t('manage.venues.reactivateAction'),
                  destructive: false,
                  onConfirm: () => void act(() => setStatus({ organizerId: v._id, status: 'active' }), t('manage.admin.reactivated')),
                })
              }
            />
          ) : (
            <View style={{ alignItems: 'flex-start' }}>
              <Button
                variant="plain"
                tone="destructive"
                label={t('manage.admin.suspend')}
                onPress={() =>
                  confirm({
                    title: t('manage.admin.suspendConfirm', { name: v.name }),
                    body: t('manage.admin.suspendBody'),
                    action: t('manage.admin.suspend'),
                    onConfirm: () => void act(() => setStatus({ organizerId: v._id, status: 'suspended' }), t('manage.admin.suspendedDone')),
                  })
                }
              />
            </View>
          )}
        </Swap>
      </Section>
    </>
  );
}
