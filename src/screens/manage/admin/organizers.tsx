import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { copyLink, publicUrl, shareLink } from '@/utils/share';

import { useToast } from '../toast';
import { confirm, useRun } from './actions';
import { logRows } from './log';
import { AdminScreen, DetailTitle, ItemRow, ListSkeleton, SearchField, Submit, ThumbIcon, useSelection, type PaneProps } from './panes';

type Organizer = NonNullable<FunctionReturnType<typeof api.adminContent.organizer>>;
type Trust = 'rule' | 'always' | 'never';

const TRUST = (['rule', 'always', 'never'] as const).map((value) => ({ value, label: t(`manage.admin.trust.${value}`) }));
const padded = { padding: space.lg } as const;
const buttons = { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } as const;

/** "Neues Venue": the form, then the owner invite link to hand over on the spot. */
function Create({ swap }: Pick<PaneProps, 'swap'>) {
  const toast = useToast();
  const createOrganizer = useMutation(api.adminContent.createOrganizer);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<{ organizerId: string; inviteToken: string }>();

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      setCreated(await createOrganizer({ name, contactName, contact }));
      haptic.success();
    } catch (e) {
      haptic.error();
      setError(errorText(e));
    }
    setBusy(false);
  };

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
          <View style={[padded, buttons]}>
            <Button
              icon="share"
              label={t('manage.admin.share')}
              style={{ flexGrow: 1 }}
              onPress={async () => {
                if ((await shareLink(path, t('manage.admin.inviteShare', { name }))) === 'copied') toast.show(t('manage.admin.copied'));
              }}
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
          </View>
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

function Detail({ o }: { o: Organizer }) {
  const router = useRouter();
  const run = useRun();
  const [now] = useState(() => Date.now());
  const update = useMutation(api.adminContent.updateOrganizer);
  const setStatus = useMutation(api.admin.setOrganizerStatus);
  const stats = useQuery(api.redemptions.adminStats, { now });
  const log = useQuery(api.admin.auditLog, { organizerId: o._id });
  const [name, setName] = useState(o.name);
  const [contactName, setContactName] = useState(o.contactName);
  const [contact, setContact] = useState(o.contact);
  const [note, setNote] = useState(o.note ?? '');
  const go = (path: string) => () => router.push(path as Href);
  const redeemed = stats?.organizers.find((x) => x.organizerId === o._id);
  const trust: Trust = o.trustedOverride === null ? 'rule' : o.trustedOverride ? 'always' : 'never';
  const dirty = name !== o.name || contactName !== o.contactName || contact !== o.contact || note !== (o.note ?? '');

  return (
    <>
      <View style={{ gap: space.sm }}>
        <DetailTitle>{o.name}</DetailTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {o.isHouse ? <Badge label={t('manage.admin.house')} muted /> : null}
          <Badge label={t(o.trusted ? 'manage.admin.trusted' : 'manage.admin.untrusted')} muted={!o.trusted} />
          {o.status === 'suspended' ? <Badge label={t('manage.admin.suspended')} /> : null}
        </View>
      </View>
      <View style={buttons}>
        <Button variant="tonal" icon="store" label={t('manage.admin.actAs')} style={{ flexGrow: 1 }} onPress={go(`/manage/${o._id}`)} />
        {o.status === 'suspended' ? (
          <Button variant="tonal" label={t('manage.admin.reactivate')} style={{ flexGrow: 1 }} onPress={() => run(() => setStatus({ organizerId: o._id, status: 'active' }), t('manage.admin.reactivated'))} />
        ) : (
          <Button
            variant="tonal"
            tone="destructive"
            label={t('manage.admin.suspend')}
            style={{ flexGrow: 1 }}
            onPress={() =>
              confirm(
                t('manage.admin.suspendConfirm', { name: o.name }),
                t('manage.admin.suspend'),
                () => run(() => setStatus({ organizerId: o._id, status: 'suspended' }), t('manage.admin.suspendedDone')),
                t('manage.admin.suspendBody'),
              )
            }
          />
        )}
      </View>

      <Section title={t('manage.admin.contactSection')}>
        <Field label={t('manage.admin.venueName')} value={name} onChangeText={setName} maxLength={80} />
        <Field label={t('manage.admin.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} />
        <Field label={t('manage.admin.contact')} value={contact} onChangeText={setContact} autoCapitalize="none" maxLength={120} />
        <Field label={t('manage.admin.note')} hint={t('manage.admin.noteHint')} value={note} onChangeText={setNote} multiline maxLength={1000} />
        {dirty ? (
          <View style={padded}>
            <Button variant="tonal" label={t('manage.shell.save')} onPress={() => run(() => update({ organizerId: o._id, name, contactName, contact, note }), t('manage.admin.saved'))} />
          </View>
        ) : null}
      </Section>

      <Section title={t('manage.admin.trustSection')} footer={t('manage.admin.trustHint', { count: o.approvedCount })}>
        <View style={padded}>
          <Segmented
            options={TRUST}
            value={trust}
            onChange={(next) => run(() => update({ organizerId: o._id, trusted: next === 'rule' ? null : next === 'always' }), t('manage.admin.saved'))}
          />
        </View>
      </Section>

      <Section title={t('manage.admin.numbers')}>
        <ListRow title={t('manage.admin.orgCounts', { events: o.eventCount, deals: o.dealCount, series: o.seriesCount })} />
        <ListRow
          title={t('manage.admin.redemptions')}
          subtitle={redeemed ? t('manage.admin.red.line', redeemed) : t(stats ? 'manage.admin.red.none' : 'manage.admin.loading')}
        />
      </Section>

      <Section title={t('manage.admin.members', { count: o.members.length })}>
        {o.members.length === 0 ? <ListRow title={t('manage.admin.noMembers')} subtitle={t('manage.admin.noMembersHint')} /> : null}
        {o.members.map((m) => (
          <ListRow key={m.membershipId} icon="person" title={m.name ?? t('manage.admin.unknown')} subtitle={t(`manage.team.role.${m.role}`, { defaultValue: m.role })} />
        ))}
        <ListRow icon="group" title={t('manage.shell.team')} onPress={go(`/manage/${o._id}/team`)} />
      </Section>

      <Section title={t('manage.admin.placesOf', { count: o.places.length })}>
        {o.places.map((p) => (
          <ListRow
            key={p._id}
            icon="place"
            title={p.name}
            subtitle={p.address}
            badge={p.status === 'hidden' ? { label: t('manage.shell.hidden'), tone: 'muted' } : undefined}
            onPress={go(`/manage/admin/place/${p._id}`)}
          />
        ))}
        {o.places.length === 0 ? <ListRow title={t('manage.admin.noPlaces')} /> : null}
      </Section>

      <Section title={t('manage.admin.nav.log')}>
        {log ? logRows(log.slice(0, 8), (path) => router.push(path as Href)) : <ListRow title={t('manage.admin.loading')} />}
        {log?.length === 0 ? <ListRow title={t('manage.admin.logEmpty')} /> : null}
        {log && log.length > 8 ? <ListRow icon="history" title={t('manage.admin.showAll')} onPress={go(`/manage/admin/log?organizer=${o._id}`)} /> : null}
      </Section>
    </>
  );
}

export function OrganizerPane({ id, swap }: PaneProps) {
  const organizer = useQuery(api.adminContent.organizer, id === 'new' ? 'skip' : { organizerId: id });
  if (id === 'new') return <Create swap={swap} />;
  if (organizer === undefined) return <ListSkeleton rows={4} thumb={false} />;
  if (!organizer) return <Message icon="empty" title={t('common.notFound')} />;
  // Mounted once loaded, so the fields start from the stored values.
  return <Detail key={organizer._id} o={organizer} />;
}

function List({ initial }: { initial?: string }) {
  const { wide, selected, open, swap, done } = useSelection(initial, (id) => `/manage/admin/organizer/${id}`);
  const organizers = useQuery(api.admin.organizers);
  const [search, setSearch] = useState('');
  const q = search.toLowerCase();
  const shown = organizers?.filter((o) => !q || [o.name, o.contactName, o.contact].some((text) => text.toLowerCase().includes(q)));

  return (
    <AdminScreen
      title={t('manage.admin.nav.organizers')}
      section="organizers"
      accessory={<Button variant="tonal" icon="add" label={t('manage.admin.new')} onPress={() => open('new')} />}
      detail={selected ? <OrganizerPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      <SearchField label={t('manage.admin.search.organizers')} onSearch={setSearch} />
      {!shown ? (
        <ListSkeleton />
      ) : shown.length === 0 ? (
        <Message
          icon="store"
          title={t(q ? 'manage.admin.noResults' : 'manage.admin.noOrganizers')}
          body={q ? t('manage.admin.noResultsFiltered') : undefined}
          action={q ? undefined : { label: t('manage.admin.newVenue'), onPress: () => open('new') }}
        />
      ) : (
        <Section>
          {shown.map((o) => (
            <ItemRow
              key={o._id}
              thumb={<ThumbIcon icon="store" />}
              title={o.name}
              subtitle={`${o.contactName} · ${o.contact}\n${t('manage.admin.counts', { places: o.placeCount, members: o.memberCount, approved: o.approvedCount })}`}
              badges={[
                o.isHouse && { label: t('manage.admin.house'), tone: 'muted' },
                o.trusted && { label: t('manage.admin.trusted'), tone: 'muted' },
                o.status === 'suspended' && { label: t('manage.admin.suspended'), tone: 'default' },
              ]}
              selected={wide && o._id === selected}
              onPress={() => open(o._id)}
            />
          ))}
        </Section>
      )}
    </AdminScreen>
  );
}

/** /manage/admin/organizers (+ /manage/admin/organizer/<id|new>): every venue; detail with contact, trust, team, places and history. */
export function AdminOrganizers({ selected }: { selected?: string }) {
  const { wide, swap, done } = useSelection(selected, (id) => `/manage/admin/organizer/${id}`);
  // Phone: the detail is its own pushed screen.
  if (selected && !wide) {
    return (
      <AdminScreen title={t(selected === 'new' ? 'manage.admin.newVenue' : 'manage.admin.venue')} section="organizers" hero={false}>
        <OrganizerPane id={selected} swap={swap} done={done} />
      </AdminScreen>
    );
  }
  return <List initial={selected} />;
}
