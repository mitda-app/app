import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoiceChips, Field, FormScreen, ListRow, Section } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { Appear, slide, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { VENUE_KINDS } from '@/utils/categories';
import { confirm } from '@/utils/confirm';
import { formatAgo } from '@/utils/format';

import { useRowAction } from './admin/actions';
import { AddressField } from './address-field';
import { Actions, AddRow, Page, PageSkeleton } from './page';

type Mine = FunctionReturnType<typeof api.requests.mine>[number];

// The kind of place; "something else" sends nothing (convex/requests.ts `kindOf`).
const OTHER = 'other';
const KINDS = [...VENUE_KINDS.map((value) => ({ value, label: t(`category.${value}`) })), { value: OTHER, label: t('manage.requests.venueKindOther') }];
const STEPS = [
  { icon: 'mail', text: t('manage.requests.steps.send') },
  { icon: 'shield', text: t('manage.requests.steps.check') },
  { icon: 'store', text: t('manage.requests.steps.setup') },
] as const;

/** What happens next, shown after a claim request went out. */
export function Sent() {
  const router = useRouter();
  return (
    <Message
      icon="checked"
      title={t('manage.requests.sentTitle')}
      body={t('manage.requests.sentBody')}
      action={{
        label: t('common.done'),
        onPress: () => router.back(),
      }}
    />
  );
}

/**
 * "How do we reach you?": the group the join and the claim form share. `values` are the mutation args.
 * Starts from `initial` (a request being changed), else from the account: its name and its mail address.
 */
export function useContact(initial?: { contactName: string; contact: string; message: string | null }) {
  const me = useQuery(api.requests.prefill);
  // Unset = untouched: the account's values show as soon as it has loaded, and a typed one wins.
  const [name, setContactName] = useState(initial?.contactName);
  const [reach, setContact] = useState(initial?.contact);
  const [message, setMessage] = useState(initial?.message ?? '');
  const contactName = name ?? me?.name ?? '';
  const contact = reach ?? me?.email ?? '';
  return {
    values: { contactName, contact, message },
    section: (
      <Section title={t('manage.requests.contactTitle')}>
        <Field label={t('manage.requests.contactName')} value={contactName} onChangeText={setContactName} autoComplete="name" maxLength={80} />
        <Field
          label={t('manage.requests.contact')}
          value={contact}
          onChangeText={setContact}
          placeholder={t('manage.requests.contactPlaceholder')}
          hint={t('manage.requests.contactHint')}
          // Phone or mail: the mail keyboard has the digits and the @.
          keyboardType="email-address"
          autoCapitalize="none"
          maxLength={120}
        />
        <Field label={t('manage.requests.message')} value={message} onChangeText={setMessage} placeholder={t('manage.requests.messagePlaceholder')} multiline maxLength={500} />
      </Section>
    ),
  };
}

/** Where a decided request stands and what happens next, as the row's lines. */
function stateText(r: Mine) {
  if (r.invited) return t('manage.requests.state.invited');
  if (r.status !== 'rejected') return t(`manage.requests.state.${r.status}`);
  const why = r.rejectReason ? t('manage.requests.reason', { reason: r.rejectReason }) : t('manage.requests.state.rejected');
  return `${why}\n${t(`manage.requests.rejectedNext.${r.kind}`)}`;
}

/** An organizer without a Place (convex/requests.ts `organizer`) is a join of its own kind. */
const kindOf = (r: Mine) => (r.noPlace ? 'noPlace' : r.kind);

const sentText = (then: number, now: number) => t('manage.requests.sentAt', { when: formatAgo(then, now) });

/** A request that waits for us: where it stands, and what its sender can do about it. */
function PendingCard({ r, now, onEdit }: { r: Mine; now: number; onEdit: () => void }) {
  const nudge = useMutation(api.requests.nudge);
  const cancel = useMutation(api.requests.cancel);
  const act = useRowAction();
  // The newest message from us, so a question we asked isn't missed.
  const thread = useQuery(api.threads.forRequest, { requestId: r._id });
  const fromUs = thread?.messages.filter((m) => m.from !== 'venue').at(-1);
  // A day after sending, and a day after each ask (convex/requests.ts NUDGE_AFTER).
  const canNudge = now - (r.nudgedAt ?? r._creationTime) >= DAY;
  return (
    <Card>
      <View style={{ gap: space.xs }}>
        <ThemedText variant="caption" tone="secondaryLabel">
          {`${t(`manage.requests.kind.${kindOf(r)}`)} · ${sentText(r._creationTime, now)}`}
        </ThemedText>
        <ThemedText variant="headline" accessibilityRole="header" aria-level={2}>
          {r.venueName}
        </ThemedText>
        {r.address ? <ThemedText tone="secondaryLabel">{r.address}</ThemedText> : null}
        <Swap id={r.nudgedAt ?? 0}>
          <ThemedText>{t(r.nudgedAt ? 'manage.requests.state.nudged' : canNudge ? 'manage.requests.state.late' : 'manage.requests.state.pending')}</ThemedText>
        </Swap>
        {fromUs ? (
          <Appear>
            <Swap id={fromUs._id}>
              <ThemedText numberOfLines={4}>{t('manage.threads.fromUs', { text: fromUs.body })}</ThemedText>
            </Swap>
          </Appear>
        ) : null}
      </View>
      <Actions>
        {canNudge ? (
          <Button variant="tonal" icon="bell" label={t('manage.requests.nudge')} onPress={() => act(() => nudge({ requestId: r._id }), t('manage.requests.nudged'))} />
        ) : null}
        {/* A claim is about a listed place: nothing of it to change, only to take back. Without a Place the form's fields don't apply. */}
        {r.kind === 'join' && !r.noPlace ? <Button variant="tonal" icon="edit" label={t('manage.requests.edit')} onPress={onEdit} /> : null}
        <Button variant="plain" icon="mail" label={t('manage.threads.toUs')} href={`/manage/join/messages?request=${r._id}` as Href} />
        <Button
          variant="plain"
          tone="destructive"
          label={t('manage.requests.cancel')}
          onPress={() =>
            confirm({
              title: t('manage.requests.cancelTitle', { name: r.venueName }),
              body: t('manage.requests.cancelBody'),
              action: t('manage.requests.cancel'),
              onConfirm: () => void act(() => cancel({ requestId: r._id }), t('manage.requests.cancelled')),
            })
          }
        />
      </Actions>
    </Card>
  );
}

/**
 * The join form: a new request, or (`request`) one that still waits, to change. Mounted per request, so the fields start
 * from it. It is the page while it shows (`FormScreen`): its one button is pinned at the bottom like every form's, with
 * `above` and `below` as the rest of the page around the fields.
 */
function JoinForm({ request, onDone, above, below }: { request?: Mine; onDone: () => void; above?: ReactNode; below?: ReactNode }) {
  const submitJoin = useMutation(api.requests.submitJoin);
  const update = useMutation(api.requests.update);
  const { slug } = useCity();
  const [venueName, setVenueName] = useState(request?.venueName ?? '');
  const [address, setAddress] = useState(request?.address ?? '');
  const [kind, setKind] = useState<string | undefined>(request ? (request.category ?? OTHER) : undefined);
  // Where the picked address suggestion is: the pin we start from when we set the place up. Unset = not picked here.
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const contact = useContact(request);
  const { busy, error, run } = useRun();

  const submit = async () => {
    const fields = {
      venueName,
      address,
      category: kind === OTHER ? undefined : kind,
      ...spot,
      ...contact.values,
    };
    const sent = await run(
      () => (request ? update({ requestId: request._id, ...fields }) : submitJoin({ citySlug: slug, ...fields })),
      t(request ? 'manage.requests.changed' : 'manage.requests.sentTitle'),
    );
    if (sent) onDone();
  };

  return (
    <FormScreen
      title={t('manage.requests.joinTitle')}
      submitLabel={t(request ? 'common.save' : 'manage.requests.submit')}
      busyLabel={request ? undefined : t('manage.requests.sending')}
      onSubmit={submit}
      busy={busy}
      error={error}
      secondary={request ? { label: t('common.discard'), onPress: onDone } : undefined}>
      {above}
      <Section title={t('manage.requests.placeTitle')} footer={request ? undefined : t('manage.requests.claimHint')}>
        <Field
          label={t('manage.requests.venueName')}
          value={venueName}
          onChangeText={setVenueName}
          placeholder={t('manage.requests.venueNamePlaceholder')}
          autoComplete="organization"
          maxLength={80}
        />
        <AddressField label={t('manage.requests.address')} value={address} onChangeText={setAddress} onPick={setSpot} placeholder={t('manage.requests.addressPlaceholder')} />
      </Section>
      <Section title={t('manage.requests.venueKind')} footer={t('manage.requests.venueKindHint')}>
        <ChoiceChips single options={KINDS} value={kind === undefined ? [] : [kind]} onChange={([next]) => setKind(next)} />
      </Section>
      {contact.section}
      {request ? null : <LegalNote note="partnerRequest" />}
      {below}
    </FormScreen>
  );
}

/**
 * /manage/join. Nothing waiting: what happens next and the form. A request waiting: its card on top (ask for an
 * answer after a day, change it, take it back), and another place only after asking, so a correction doesn't become a
 * second request. Decided requests stay listed below.
 */
export function ManageJoin() {
  const mine = useQuery(api.requests.mine);
  // "Gesendet vor …" and when a nudge is allowed move on while the page is open.
  const now = useNow();
  // 'idle', 'new' (another place, asked for), or the id of the waiting request being changed.
  const [mode, setMode] = useState('idle');

  if (!mine) {
    return (
      <Page title={t('manage.requests.joinTitle')}>
        <PageSkeleton />
      </Page>
    );
  }
  const pending = mine.filter((r) => r.status === 'pending');
  const decided = mine.filter((r) => r.status !== 'pending');
  const editing = pending.find((r) => r._id === mode);
  const adding = pending.length === 0 || mode === 'new';
  const back = () => setMode('idle');

  const another = () =>
    confirm({
      title: t('manage.requests.anotherTitle', { name: pending[0].venueName }),
      body: t('manage.requests.anotherBody'),
      action: t('manage.requests.anotherYes'),
      destructive: false,
      onConfirm: () => setMode('new'),
    });

  // What waits comes first: nobody should have to look for their own request.
  const waiting = pending.map((r) => (
    <Appear key={r._id}>
      <PendingCard r={r} now={now} onEdit={() => setMode(r._id)} />
    </Appear>
  ));
  const earlier =
    decided.length > 0 ? (
      <Animated.View layout={slide}>
        <Section title={t('manage.requests.mine')}>
          {decided.map((r) => (
            <ListRow
              key={r._id}
              meta={`${t(`manage.requests.kind.${kindOf(r)}`)}· ${sentText(r._creationTime, now)}`}
              title={r.venueName}
              subtitle={stateText(r)}
              badge={{
                label: t(`manage.requests.status.${r.status}`),
                tone: r.status === 'rejected' ? 'muted' : 'default',
              }}
              // Approved: the row is the way into the Place.
              href={r.status === 'approved' && !r.invited ? ('/manage' as Href) : undefined}
            />
          ))}
        </Section>
      </Animated.View>
    ) : null;

  // A form is the page while it shows, with its button pinned at the bottom.
  if (editing) return <JoinForm key={editing._id} request={editing} onDone={back} below={earlier} />;
  if (adding) {
    return (
      <JoinForm
        key="new"
        onDone={back}
        above={
          <>
            {waiting}
            {/* The one moment that explains: what comes after the form, before anyone fills it in. */}
            <StoryCard crew={['shop']} align="start" eyebrow={t('manage.requests.stepsEyebrow')} title={t('manage.requests.stepsTitle')} rows={STEPS} />
          </>
        }
        below={earlier}
      />
    );
  }
  return (
    <Page title={t('manage.requests.joinTitle')}>
      {waiting}
      <Section footer={t('manage.requests.anotherHint')}>
        <AddRow label={t('manage.requests.another')} onPress={another} />
      </Section>
      {earlier}
    </Page>
  );
}
