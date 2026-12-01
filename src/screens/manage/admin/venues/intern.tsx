// "Intern" on a venue's page: what only we see and set, as rows that say what is stored. The page has no fields: a tap
// on a row opens that one thing in a sheet with its own save (owner, 2026-12-01: information and input must not look alike).
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section } from '@/components/form';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { SheetHost, useRowAction } from '../actions';
import { dots } from '../panes';

type Venue = NonNullable<FunctionReturnType<typeof api.adminContent.venue>>;
type Level = Venue['trust'];

const LEVELS = (['new', 'trusted', 'partner'] as const).map((value) => ({ value, label: t(`manage.venues.level.${value}`) }));
const padded = { padding: space.lg } as const;
// The texts we keep about a venue: each is one row, and one field in its sheet.
const TEXTS = {
  note: { label: t('manage.admin.note'), hint: t('manage.admin.noteHint'), multiline: true, maxLength: 1000 },
  name: { label: t('manage.admin.venueName'), maxLength: 80 },
  contactName: { label: t('manage.admin.contactName'), maxLength: 80 },
  contact: { label: t('manage.admin.contact'), maxLength: 120, autoCapitalize: 'none' },
} as const;
type TextKey = keyof typeof TEXTS;

/** The level as one choice with what it means; the venue hears of a change (admin.setTrust), so the sheet says so before. */
function TrustSheet({ v, onClose }: { v: Venue; onClose: () => void }) {
  const act = useRowAction();
  const setTrust = useMutation(api.admin.setTrust);
  const [level, setLevel] = useState<Level>(v.trust);
  const set = (trust: Level | null) => {
    onClose();
    void act(() => setTrust({ organizerId: v._id, trust }), t('manage.venues.trust.done'));
  };
  return (
    <SheetHost onClose={onClose}>
      <Sheet
        title={t('manage.venues.trust.sheet', { name: v.name })}
        body={t('manage.venues.trust.confirmBody')}
        footnote={t(`manage.venues.trust.what.${level}`)}
        onClose={onClose}
        actions={
          <>
            <Button label={t('manage.venues.trust.action')} disabled={level === v.trust} onPress={() => set(level)} />
            {v.trustSet ? <Button variant="plain" icon="repeat" label={t('manage.venues.trust.reset')} onPress={() => set(null)} /> : null}
          </>
        }>
        <Section>
          <ChoiceChips single options={LEVELS} value={[level]} onChange={([next]) => setLevel(next)} />
        </Section>
      </Sheet>
    </SheetHost>
  );
}

/** One stored text in its sheet: the field, and a save that sends only this one and closes. */
function TextSheet({ field, stored, save, onClose }: { field: (typeof TEXTS)[TextKey]; stored: string; save: (text: string) => Promise<unknown>; onClose: () => void }) {
  const [text, setText] = useState(stored);
  const { busy, error, run } = useRun();
  const submit = async () => {
    if (await run(() => save(text), t('manage.admin.saved'))) onClose();
  };
  return (
    <SheetHost onClose={onClose}>
      <Sheet
        title={field.label}
        onClose={onClose}
        status={{ text: error, error: true }}
        actions={<Button label={busy ? t('manage.shell.saving') : t('manage.shell.save')} busy={busy} disabled={text.trim() === stored.trim()} onPress={submit} />}>
        <Section>
          <Field {...field} value={text} onChangeText={setText} />
        </Section>
      </Sheet>
    </SheetHost>
  );
}

/** Trust, the internal note, name and contact, the team, the history, suspend. */
export function Intern({ v }: { v: Venue }) {
  const router = useRouter();
  const act = useRowAction();
  const update = useMutation(api.adminContent.updateOrganizer);
  const setStatus = useMutation(api.admin.setOrganizerStatus);
  const [editing, setEditing] = useState<TextKey | 'trust'>();
  const close = () => setEditing(undefined);
  const go = (path: string) => () => router.push(path as Href);
  const suspended = v.status === 'suspended';
  // Partner is only ever set by hand: partner without a set level is the house venue (the query has no isHouse).
  const house = v.trust === 'partner' && !v.trustSet;
  const mode = v.trustSet
    ? t('manage.venues.trust.manual')
    : v.approvedCount >= v.trustAfter
      ? t('manage.venues.trust.autoReached', { total: v.trustAfter })
      : t('manage.venues.trust.auto', { done: v.approvedCount, total: v.trustAfter });
  const stored = { note: v.note ?? '', name: v.name, contactName: v.contactName, contact: v.contact };
  // What is stored, under its label; the pencil says a tap changes it.
  const row = (key: TextKey, empty: string) => <ListRow key={key} meta={TEXTS[key].label} title={stored[key] || empty} accessory="edit" onPress={() => setEditing(key)} />;

  return (
    <>
      <Section title={t('manage.venues.trust.title')} footer={house ? t('manage.venues.trust.house') : mode}>
        <ListRow
          icon="shield"
          title={t(`manage.venues.level.${v.trust}`)}
          subtitle={t(`manage.venues.trust.what.${v.trust}`)}
          accessory="edit"
          onPress={house ? undefined : () => setEditing('trust')}
        />
      </Section>
      <Section title={t('manage.venues.noteTitle')}>{row('note', t('manage.venues.noNote'))}</Section>
      <Section title={t('manage.venues.contactTitle')}>
        {row('name', t('manage.venues.notSet'))}
        {row('contactName', t('manage.venues.notSet'))}
        {row('contact', t('manage.venues.notSet'))}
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
      {editing === 'trust' ? (
        <TrustSheet v={v} onClose={close} />
      ) : editing ? (
        <TextSheet key={editing} field={TEXTS[editing]} stored={stored[editing]} save={(text) => update({ organizerId: v._id, [editing]: text })} onClose={close} />
      ) : null}
    </>
  );
}
