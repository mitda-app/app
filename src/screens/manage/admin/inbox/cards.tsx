// The inbox card (docs/tech/ADMIN.md "Inbox", "Join in one card"): the item as a guest will see it, its facts, and the
// decision. One component per kind; the screen (../index.tsx) owns the list, the selection and the keys.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Field, ListRow, Section, SwitchRow } from '@/components/form';
import { openLink } from '@/components/link-card';
import { Appear } from '@/components/motion';
import type { LatLng } from '@/components/pin-picker';
import { DealPreview, EventPreview, PlacePreview } from '@/components/preview';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate, formatLong, formatWeekdays } from '@/utils/format';

import { gapLabel } from '../../gaps';
import { Actions, ExpandRow, InfoCard } from '../../page';
import { DiscardSheet, ReasonSheet, useRowAction } from '../actions';
import { dots, VenueFilter, type Line } from '../panes';
import { PinField } from '../pin';
import { SavedReplies } from '../replies';
import { AdminThread } from '../thread';
import { useClaim, useDecisions, type Entry, type EntryOf } from './decide';
import { waited } from './logic';

/** What a key press does on the open card (wide web). Only the keys the card offers. */
export type CardKeys = Partial<Record<'approve' | 'return' | 'edit' | 'seen', () => void>>;

type Props = {
  entry: Entry;
  /** How many items of this venue wait in `review` (event, deal, series): "Alle von … freigeben" from 2. */
  bulk: number;
  /** The admin committed to a decision: the screen moves on to the next entry (before the server answers). */
  onDecided: () => void;
  /** A join became a venue: the screen offers the way to its page. */
  onJoined: (venue: { organizerId: string; name: string }) => void;
  onKeys: (keys: CardKeys | null) => void;
  /** Wide web: the buttons say their key. */
  wide: boolean;
};
type KindProps<K extends Entry['kind']> = Omit<Props, 'entry'> & { entry: EntryOf<K>; locked: boolean };

const category = (c: string) => t(`category.${c}`, { defaultValue: c });
const signal = (k: string) => t(`awareness.signal.${k}.label`);
const venueName = (e: Entry) => e.venue?.name ?? t('manage.inbox.someVenue');
const lines = (...parts: Line[]) => parts.filter(Boolean).join('\n') || undefined;
const missing = (gaps: readonly Parameters<typeof gapLabel>[0][]) => gaps.length > 0 && t('manage.admin.gapsLine', { list: gaps.map(gapLabel).join(' · ') });
const ages = (x: { ageMin?: number | null; ageMax?: number | null }) =>
  dots(x.ageMin != null && t('feed.age', { age: x.ageMin }), x.ageMax != null && t('manage.content.ageTo', { age: x.ageMax }));
const reportReason = (r: { reason: string; kind?: string }) => t(`report.${r.kind === 'round' ? 'round' : 'reason'}.${r.reason}`, { defaultValue: r.reason });
// Entered by a venue or by us; anything else was read from a source (docs/tech/FINDS.md).
const OWN_SOURCES = ['organizer', 'manual', 'sample'];
const grow = { flexGrow: 1 } as const;
const padded = { padding: space.lg } as const;

/** The card's keys, current on every render; gone when the card closes or is locked. */
function useKeys(onKeys: Props['onKeys'], keys: CardKeys | null) {
  useEffect(() => onKeys(keys));
  useEffect(() => () => onKeys(null), [onKeys]);
}

/** The quiet line of shortcuts under a card's buttons, wide web only. */
function KeyLine({ wide, keys }: { wide: boolean; keys: [keyof CardKeys, string][] }) {
  if (!wide || keys.length === 0) return null;
  const list = keys.map(([k, label]) => `${t(`manage.inbox.keys.hint.${k}`)} ${label}`).join(' · ');
  return (
    <ThemedText variant="caption" tone="tertiaryLabel" style={{ paddingHorizontal: space.xs }}>
      {t('manage.inbox.keys.line', { list })}
    </ThemedText>
  );
}

/** Facts under a preview, one per line. */
function Facts({ facts }: { facts: Line[] }) {
  const shown = facts.filter(Boolean);
  if (shown.length === 0) return null;
  return (
    <ThemedText variant="subhead" tone="secondaryLabel" selectable style={{ paddingHorizontal: space.xs }}>
      {shown.join('\n')}
    </ThemedText>
  );
}

/**
 * Asks for the words of a decision (return, take down, decline): saved replies above a text field. `required`: the
 * button waits for text. Mounted while open, so every use starts empty.
 */
function ReasonBox({
  title,
  hint,
  action,
  fill,
  required,
  onSubmit,
  onCancel,
}: {
  title: string;
  hint: string;
  action: string;
  fill?: { venue?: string; title?: string };
  required?: boolean;
  onSubmit: (reason: string | undefined) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState('');
  const reason = text.trim();
  return (
    <Appear style={{ gap: space.md }}>
      <Section title={title}>
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg }}>
          <SavedReplies kind="return" fill={fill} onPick={setText} />
        </View>
        <Field label={t('manage.inbox.message')} hint={hint} value={text} onChangeText={setText} multiline maxLength={300} />
      </Section>
      <Actions>
        <Button variant="tonal" tone="destructive" label={action} style={grow} disabled={required && !reason} onPress={() => onSubmit(reason || undefined)} />
        <Button variant="plain" label={t('manage.inbox.cancel')} style={grow} onPress={onCancel} />
      </Actions>
    </Appear>
  );
}

/** The item as a guest will see it, with the facts the old queue showed. */
function ItemPreview({ entry }: { entry: EntryOf<'event' | 'deal' | 'series' | 'placeChange'> }) {
  switch (entry.kind) {
    case 'event': {
      const e = entry.card;
      return (
        <>
          <EventPreview {...e} />
          <Facts
            facts={[
              formatLong(e.startsAt),
              dots(...e.categories.map(category), t(`setting.${e.setting}`)),
              e.ticketUrl,
              e.seriesId && t('manage.admin.fromSeries'),
              !OWN_SOURCES.includes(e.source) && t('manage.admin.finds.foundAt', { source: e.source }),
            ]}
          />
          {!OWN_SOURCES.includes(e.source) && e.sourceUrl ? (
            <Button variant="plain" icon="external" label={t('manage.admin.finds.openSource')} style={{ alignSelf: 'flex-start' }} onPress={() => openLink({ url: e.sourceUrl!, platform: 'web' })} />
          ) : null}
        </>
      );
    }
    case 'deal': {
      const d = entry.card;
      return (
        <>
          <DealPreview title={d.title} description={d.description} tiers={d.tiers} />
          <Facts
            facts={[
              d.placeName,
              dots(
                formatWeekdays(d.validWeekdays),
                d.validFromTime && d.validToTime && `${d.validFromTime}–${d.validToTime}`,
                d.validFromDate != null && t('manage.admin.from', { date: formatDate(d.validFromDate) }),
                d.validToDate != null && t('manage.admin.until', { date: formatDate(d.validToDate) }),
              ),
              dots(ages(d), d.cap && t(`manage.admin.cap.${d.cap.period}`, { count: d.cap.count })),
              ...d.tiers.map((tier) => tier.condition && `${t('deal.tier', { count: tier.minGroupSize })}: ${tier.condition}`),
              d.rules.length ? d.rules.map((r) => t(`manage.content.dealRule.${r}`)).join(' · ') : null,
              d.finePrint,
              d.titleAlcoholFree && `${t('manage.content.alcoholFree')}: ${d.titleAlcoholFree}`,
              ...d.tiers.map((tier) => d.titleAlcoholFree && tier.perkAlcoholFree && `${t('deal.tier', { count: tier.minGroupSize })}: ${tier.perkAlcoholFree}`),
            ]}
          />
        </>
      );
    }
    case 'series': {
      const s = entry.card;
      return (
        <>
          {/* shortcut: the first date is read in device time (venue timezone = device timezone, as in DateTimeField); the series has no picture of its own. */}
          <EventPreview {...s} startsAt={new Date(`${s.startsOn}T${s.startTime}`).getTime()} image={null} noImage={false} />
          <Facts
            facts={[
              dots(
                t(`manage.admin.freq.${s.freq}`),
                s.nth != null && (s.nth === -1 ? t('manage.admin.nthLast') : t('manage.admin.nth', { nth: s.nth })),
                formatWeekdays([s.weekday]),
                s.startTime,
                s.durationMin != null && t('manage.admin.minutes', { count: s.durationMin }),
              ),
              // startsOn / endsOn are city-local 'YYYY-MM-DD' strings; shown as stored.
              dots(t('manage.admin.from', { date: s.startsOn }), s.endsOn && t('manage.admin.until', { date: s.endsOn })),
              dots(...s.categories.map(category), t(`setting.${s.setting}`)),
            ]}
          />
        </>
      );
    }
    case 'placeChange': {
      const p = entry.card;
      return (
        <>
          <PlacePreview name={p.pendingChange.name} image={p.image} noImage={p.noImage} categories={[]} priceLevel={0} />
          <Facts facts={[t('manage.admin.old', p), t('manage.admin.changeTo', p.pendingChange), missing(p.gaps)]} />
        </>
      );
    }
  }
}

/** The venue form of an item: an admin's save there approves it and tells the venue what changed. */
function formOf(entry: EntryOf<'event' | 'deal' | 'series' | 'placeChange'>) {
  if (entry.kind === 'placeChange') return `/manage/admin/place/${entry.id}`;
  const org = entry.card.organizerId;
  return org ? `/manage/${org}/${entry.kind}/${entry.id}` : null;
}

/** review: Freigeben (the one filled button), Anpassen & freigeben, Zurückgeben, and "Alle von … freigeben". */
function Review({ entry, bulk, onDecided, onKeys, wide, locked }: KindProps<'event' | 'deal' | 'series' | 'placeChange'>) {
  const router = useRouter();
  const run = useRowAction();
  const { reviewItem, approveAll } = useDecisions();
  const [asking, setAsking] = useState(false);
  const form = formOf(entry);
  const venue = venueName(entry);
  // What a source found is discarded, not returned to a venue: nobody sent it (docs/tech/FINDS.md "Discarding a find").
  const found = entry.kind === 'event' && !OWN_SOURCES.includes(entry.card.source);
  const decide = (approve: boolean, reason?: string) => {
    onDecided();
    run(() => reviewItem({ kind: entry.kind, id: entry.id, approve, reason }), t(approve ? 'manage.admin.approved' : 'manage.inbox.returned'));
  };
  const approve = () => decide(true);
  const edit = form ? () => router.push(form as Href) : undefined;
  // Name and address are checked in the admin's place form, which doesn't approve by saving: there it stays "Bearbeiten".
  const editLabel = t(entry.kind === 'placeChange' ? 'manage.inbox.edit' : 'manage.inbox.editApprove');
  useKeys(onKeys, locked ? null : { approve, edit, return: () => setAsking(true) });

  return (
    <>
      <ItemPreview entry={entry} />
      {locked ? null : asking && found ? (
        <DiscardSheet eventId={entry.id} onClose={() => setAsking(false)} onDone={onDecided} />
      ) : asking ? (
        <ReasonBox
          title={t('manage.inbox.returnTitle')}
          hint={t('manage.inbox.returnHint')}
          action={t('manage.inbox.return')}
          fill={{ venue, title: entry.title }}
          required
          onSubmit={(reason) => decide(false, reason)}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <>
          <Actions>
            <Button icon="check" label={t('manage.admin.approve')} style={grow} onPress={approve} />
            {edit ? <Button variant="tonal" icon="edit" label={editLabel} style={grow} onPress={edit} /> : null}
            <Button variant="plain" tone="destructive" label={found ? t('manage.admin.finds.discard.action') : t('manage.inbox.return')} style={grow} onPress={() => setAsking(true)} />
          </Actions>
          {bulk > 1 && entry.venue ? (
            <Button
              variant="plain"
              icon="checked"
              label={t('manage.admin.approveAll', { name: venue, count: bulk })}
              style={{ alignSelf: 'flex-start' }}
              onPress={() =>
                confirm({
                  title: t('manage.admin.approveAllConfirm', { name: venue, count: bulk }),
                  action: t('manage.admin.approve'),
                  destructive: false,
                  onConfirm: () => {
                    onDecided();
                    run(
                      () => approveAll({ organizerId: entry.venue!.id }),
                      (done) => t('manage.admin.approvedCount', { count: done.events + done.deals + done.series }),
                    );
                  },
                })
              }
            />
          ) : null}
          <KeyLine
            wide={wide}
            keys={[
              ['approve', t('manage.admin.approve')],
              ['return', t('manage.inbox.return')],
              ...(edit ? [['edit', editLabel] as [keyof CardKeys, string]] : []),
            ]}
          />
        </>
      )}
    </>
  );
}

/** look: already live (trusted venue). Gesehen is the common case; Rausnehmen hides it and lowers the venue's level. */
function Look({ entry, onDecided, onKeys, wide, locked }: KindProps<'event' | 'deal' | 'series'>) {
  const router = useRouter();
  const run = useRowAction();
  const { seen, pull } = useDecisions();
  const [asking, setAsking] = useState(false);
  const form = formOf(entry);
  const venue = venueName(entry);
  const markSeen = () => {
    onDecided();
    run(() => seen({ kind: entry.kind, id: entry.id }), t('manage.inbox.seenDone'));
  };
  const edit = form ? () => router.push(form as Href) : undefined;
  useKeys(onKeys, locked ? null : { approve: markSeen, seen: markSeen, edit, return: () => setAsking(true) });

  return (
    <>
      <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
        {t('manage.inbox.lookLine', { venue })}
      </ThemedText>
      <ItemPreview entry={entry} />
      {locked ? null : asking ? (
        <ReasonBox
          title={t('manage.inbox.pullTitle')}
          hint={t('manage.inbox.pullHint', { venue })}
          action={t('manage.inbox.pull')}
          fill={{ venue, title: entry.title }}
          required
          onSubmit={(reason) => {
            onDecided();
            run(() => pull({ kind: entry.kind, id: entry.id, reason: reason! }), t('manage.inbox.pulled', { venue }));
          }}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <>
          <Actions>
            <Button icon="check" label={t('manage.inbox.seen')} style={grow} onPress={markSeen} />
            {edit ? <Button variant="tonal" icon="edit" label={t('manage.inbox.edit')} style={grow} onPress={edit} /> : null}
            <Button variant="plain" tone="destructive" label={t('manage.inbox.pull')} style={grow} onPress={() => setAsking(true)} />
          </Actions>
          <KeyLine
            wide={wide}
            keys={[
              ['seen', t('manage.inbox.seen')],
              ['return', t('manage.inbox.pull')],
              ...(edit ? [['edit', t('manage.inbox.edit')] as [keyof CardKeys, string]] : []),
            ]}
          />
        </>
      )}
    </>
  );
}

/** Awareness signals a venue newly claims (convex/awareness.ts): a wrong one does harm, so each is checked by hand. */
function Awareness({ entry, onDecided, onKeys, wide, locked }: KindProps<'awareness'>) {
  const router = useRouter();
  const run = useRowAction();
  const { awareness } = useDecisions();
  const [asking, setAsking] = useState(false);
  const a = entry.card;
  const decide = (approve: boolean, reason?: string) => {
    onDecided();
    run(() => awareness({ kind: a.kind, id: a._id, approve, reason }), t(approve ? 'manage.admin.approved' : 'manage.inbox.returned'));
  };
  const approve = () => decide(true);
  const edit = a.organizerId ? () => router.push(`/manage/${a.organizerId}/${a.kind}/${a._id}` as Href) : undefined;
  useKeys(onKeys, locked ? null : { approve, edit, return: () => setAsking(true) });

  return (
    <>
      <Section>
        <ListRow
          meta={dots(a.startsAt != null && formatLong(a.startsAt), a.placeName)}
          title={a.title}
          subtitle={t('manage.awareness.claimed', { list: a.pending.map(signal).join(', ') })}
          badge={{ label: t(`manage.awareness.kind.${a.kind}`), tone: 'muted' }}
        />
      </Section>
      <Facts facts={[a.live.length > 0 && t('manage.awareness.live', { list: a.live.map(signal).join(', ') })]} />
      {locked ? null : asking ? (
        <ReasonBox
          title={t('manage.inbox.returnTitle')}
          hint={t('manage.inbox.returnHint')}
          action={t('manage.inbox.return')}
          fill={{ venue: venueName(entry), title: a.title }}
          onSubmit={(reason) => decide(false, reason)}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <>
          <Actions>
            <Button icon="check" label={t('manage.admin.approve')} style={grow} onPress={approve} />
            {edit ? <Button variant="tonal" icon="edit" label={t('manage.inbox.edit')} style={grow} onPress={edit} /> : null}
            <Button variant="plain" tone="destructive" label={t('manage.inbox.return')} style={grow} onPress={() => setAsking(true)} />
          </Actions>
          <KeyLine wide={wide} keys={[['approve', t('manage.admin.approve')], ['return', t('manage.inbox.return')], ...(edit ? [['edit', t('manage.inbox.edit')] as [keyof CardKeys, string]] : [])]} />
        </>
      )}
    </>
  );
}

/** join | claim: the request's facts; a join gets its pin and "Gleich veröffentlichen" in the same card. */
function Request({ entry, onDecided, onJoined, onKeys, locked }: KindProps<'join' | 'claim'>) {
  const run = useRowAction();
  const { approveRequest, rejectRequest } = useDecisions();
  const r = entry.card;
  const join = r.kind === 'join';
  const start = r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null;
  const [pin, setPin] = useState<LatLng | null>(start);
  const [moved, setMoved] = useState(false);
  const [publish, setPublish] = useState(r.located);
  const [mapOpen, setMapOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  useKeys(onKeys, null); // a new venue is created by hand, never by a key

  // A claim keeps the listing's pin unless it was moved; a join always sends the one it shows.
  const at = join || moved ? (pin ?? {}) : {};
  const accept = (placeId?: Id<'places'>) => {
    onDecided();
    run(
      () => approveRequest({ requestId: r._id, ...at, ...(placeId && { placeId }), ...(join && !placeId && { publish }) }),
      (done) => {
        if (join && !placeId) {
          onJoined({ organizerId: done.organizerId, name: r.venueName });
          return t(done.published ? 'manage.inbox.joinedLive' : 'manage.inbox.joinedHidden', { name: r.venueName });
        }
        return t('manage.inbox.claimed', { name: r.venueName });
      },
    );
  };
  const movePin = (next: LatLng) => {
    setPin(next);
    setMoved(true);
  };

  return (
    <>
      <Section>
        <ListRow
          title={r.venueName}
          subtitle={lines(
            r.nudgedAt != null && t('manage.admin.nudged', { date: formatDate(r.nudgedAt) }),
            r.address,
            r.category && t('manage.admin.statedKind', { kind: category(r.category) }),
            dots(r.contactName, r.contact),
            r.email,
            r.userName && t('manage.admin.account', { name: r.userName }),
            r.placeName && t('manage.admin.listedAs', { name: r.placeName }),
            !r.userId && t('manage.admin.noAccount'),
            r.match && t('manage.admin.match', { name: r.match.name, address: r.match.address }),
            r.message && `„${r.message}“`,
            missing(r.gaps),
            formatDate(r._creationTime),
          )}
          badge={{ label: t(`manage.requests.kind.${r.kind}`), tone: 'muted' }}
        />
        {join ? (
          <>
            <PinField value={pin} onChange={movePin} address={r.address} />
            <View style={{ paddingHorizontal: space.lg }}>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t(r.located ? 'manage.inbox.pinLocated' : 'manage.inbox.pinGuessed')}
              </ThemedText>
            </View>
            <SwitchRow label={t('manage.inbox.publishNow')} hint={t('manage.inbox.publishHint')} value={publish} onValueChange={setPublish} />
          </>
        ) : mapOpen ? (
          <Appear>
            <PinField value={pin} onChange={movePin} address={r.address} />
          </Appear>
        ) : (
          <ExpandRow icon="place" title={t('manage.admin.fixPin')} open={false} onToggle={locked ? undefined : () => setMapOpen(true)} />
        )}
      </Section>
      {join && !publish ? <Facts facts={[t('manage.admin.joinNext')]} /> : null}
      {locked ? null : asking ? (
        <ReasonBox
          title={t('manage.inbox.declineTitle')}
          hint={t('manage.inbox.declineHint')}
          action={t('manage.inbox.decline')}
          fill={{ venue: r.venueName }}
          onSubmit={(reason) => {
            onDecided();
            run(() => rejectRequest({ requestId: r._id, reason }), t('manage.inbox.declined'));
          }}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <Actions>
          <Button icon="check" label={t('manage.inbox.accept')} style={grow} onPress={() => accept()} />
          {r.match ? <Button variant="tonal" icon="store" label={t('manage.admin.takeOver')} style={grow} onPress={() => accept(r.match!.placeId)} /> : null}
          <Button variant="plain" tone="destructive" label={t('manage.inbox.decline')} style={grow} onPress={() => setAsking(true)} />
        </Actions>
      )}
      {/* Ask the requester first: the conversation moves to the venue on approval. */}
      <Section title={t('manage.inbox.askFirst')}>
        <View style={padded}>
          <AdminThread compact target={{ requestId: r._id }} about={{ kind: 'request', id: r._id, title: r.venueName }} />
        </View>
      </Section>
    </>
  );
}

/** report: what was reported, the public page, Erledigt or Erledigt-war-berechtigt (lowers the venue's level). Rounds: as before. */
function Report({ entry, onDecided, onKeys, wide, locked }: KindProps<'report'>) {
  const router = useRouter();
  const run = useRowAction();
  const { resolve } = useDecisions();
  const banUser = useMutation(api.adminContent.banUser);
  const r = entry.card;
  const venue = venueName(entry);
  const [banning, setBanning] = useState<{ userId: Id<'users'>; name: string; preset: string }>();
  const done = (upheld?: boolean) => {
    onDecided();
    run(() => resolve({ id: r._id, ...(upheld && { upheld }) }), upheld ? t('manage.inbox.upheldDone', { venue }) : t('report.admin.doneToast'));
  };
  const resolveIt = () => done();
  useKeys(onKeys, locked ? null : { approve: resolveIt });
  const link = r.round ? (r.round.eventId ? `/e/${r.round.eventId}` : null) : r.title ? `/${r.kind === 'event' ? 'e' : 'p'}/${r.targetId}` : null;
  const name: string = r.round?.aboutName ?? t('report.admin.deletedAccount');

  return (
    <>
      <Section>
        <ListRow
          meta={`${reportReason(r)} · ${formatDate(r._creationTime)}`}
          title={r.round ? t('report.admin.roundAbout', { name }) : (r.title ?? t('report.admin.gone'))}
          subtitle={lines(
            r.round && r.title,
            r.note && `„${r.note}“`,
            r.email && t('report.admin.replyTo', { email: r.email }),
            r.round && t('report.admin.reportedBy', { name: r.round.byName ?? t('report.admin.deletedAccount') }),
          )}
        />
        {link ? <ListRow icon="external" title={t('manage.inbox.openItem')} accessibilityRole="link" onPress={() => router.push(link as Href)} /> : null}
      </Section>
      {locked ? null : (
        <>
          <Actions>
            <Button icon="check" label={t('manage.inbox.resolve')} style={grow} onPress={resolveIt} />
            {r.organizerId ? (
              <Button
                variant="plain"
                tone="destructive"
                label={t('manage.inbox.upheld')}
                style={grow}
                onPress={() => confirm({ title: t('manage.inbox.upheldConfirm'), body: t('manage.inbox.upheldBody', { venue }), action: t('manage.inbox.upheld'), onConfirm: () => done(true) })}
              />
            ) : null}
            {r.round?.roundId ? <CloseRound roundId={r.round.roundId} /> : null}
            {r.round?.aboutId && !r.round.aboutBanned ? (
              <Button
                variant="plain"
                tone="destructive"
                icon="shield"
                label={t('report.admin.ban')}
                onPress={() => setBanning({ userId: r.round!.aboutId!, name, preset: t('report.admin.banPreset', { reason: reportReason(r) }) })}
              />
            ) : null}
          </Actions>
          <KeyLine wide={wide} keys={[['approve', t('manage.inbox.resolve')]]} />
        </>
      )}
      {banning ? (
        // The ban sheet of /manage/admin/users, with this report as the first reason. Account only (full=false); blocking the devices stays there.
        <ReasonSheet
          title={t('manage.admin.banTitle', { name: banning.name })}
          presets={[banning.preset, t('manage.admin.banReasons.harassment')]}
          action={t('manage.admin.ban')}
          hint={t('manage.admin.banHint')}
          onClose={() => setBanning(undefined)}
          onSubmit={(reason) => {
            setBanning(undefined);
            run(() => banUser({ userId: banning.userId, reason: reason ?? '', full: false }), t('manage.admin.bannedDone'));
          }}
        />
      ) : null}
    </>
  );
}

function CloseRound({ roundId }: { roundId: Id<'rounds'> }) {
  const run = useRowAction();
  const closeRound = useMutation(api.rounds.adminClose);
  return (
    <Button
      variant="plain"
      tone="destructive"
      label={t('report.admin.closeRound')}
      onPress={() =>
        confirm({
          title: t('report.admin.closeRoundConfirm'),
          body: t('report.admin.closeRoundBody'),
          action: t('report.admin.closeRound'),
          onConfirm: () => run(() => closeRound({ roundId }), t('report.admin.roundClosed')),
        })
      }
    />
  );
}

/** message: the venue, a requester or a mail contact wrote last. It stays until it is answered or marked done here. */
function Conversation({ entry, onDecided, onKeys }: KindProps<'thread'>) {
  const c = entry.card;
  const run = useRowAction();
  const read = useMutation(api.threads.adminRead);
  useKeys(onKeys, null);
  const target = c.organizerId ? { organizerId: c.organizerId } : c.requestId ? { requestId: c.requestId } : { threadId: c.threadId };
  return (
    <Section>
      <View style={padded}>
        {/* A mail contact has no venue page to read the rest on: its card shows the whole exchange. */}
        <AdminThread compact={!c.email} target={target} onSent={onDecided} />
        {/* Nothing to answer (a thank-you, spam): it leaves the inbox without a reply. */}
        <Actions>
          <Button
            variant="plain"
            tone="secondaryLabel"
            icon="check"
            label={t('manage.inbox.threadDone')}
            onPress={() => {
              onDecided();
              run(() => read({ threadId: c.threadId, done: true }), t('manage.inbox.threadDoneToast'));
            }}
          />
        </Actions>
      </View>
    </Section>
  );
}

/** mail: a mail we could not put into a conversation. Zuordnen (to a venue) or Verwerfen. */
function Mail({ entry, onDecided, onKeys, locked }: KindProps<'mail'>) {
  const run = useRowAction();
  const { attach, dismiss } = useDecisions();
  const organizers = useQuery(api.admin.organizers);
  const [venue, setVenue] = useState<Id<'organizers'>>();
  const m = entry.card;
  const id = entry.id as Id<'inboundMail'>;
  useKeys(onKeys, null);

  return (
    <>
      <Section>
        <ListRow
          meta={t('manage.inbox.mailFrom', { from: m.from })}
          title={m.subject ?? m.from}
          subtitle={lines(m.reason && t(`manage.inbox.mailWhy.${m.reason}`, { defaultValue: m.reason }))}
        />
        <View style={padded}>
          <ThemedText selectable>{m.text ?? t('manage.inbox.noText')}</ThemedText>
        </View>
      </Section>
      {locked ? null : (
        <Section title={t('manage.inbox.attachTo')}>
          <View style={[padded, { gap: space.md }]}>
            <View style={{ flexDirection: 'row' }}>
              <VenueFilter organizers={organizers} value={venue} onChange={setVenue} />
            </View>
            <Actions>
              <Button
                icon="check"
                label={t('manage.inbox.attach')}
                style={grow}
                // Ready: filled once a venue is picked and there is text to post.
                disabled={!venue || !m.text}
                onPress={() => {
                  onDecided();
                  run(() => attach({ id, organizerId: venue }), t('manage.inbox.attached'));
                }}
              />
              <Button
                variant="plain"
                tone="destructive"
                label={t('manage.inbox.dismiss')}
                style={grow}
                onPress={() =>
                  confirm({
                    title: t('manage.inbox.dismissConfirm'),
                    body: t('manage.inbox.dismissBody'),
                    action: t('manage.inbox.dismiss'),
                    onConfirm: () => {
                      onDecided();
                      run(() => dismiss({ id }), t('manage.inbox.dismissed'));
                    },
                  })
                }
              />
            </Actions>
          </View>
        </Section>
      )}
    </>
  );
}

/** What kind it is, whose, since when; and the way to the venue. */
function Head({ entry, clock }: { entry: Entry; clock: number }) {
  const router = useRouter();
  const w = waited(entry.waitingSince, clock);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
      <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1, paddingHorizontal: space.xs }}>
        {dots(
          t(`manage.inbox.kind.${entry.kind}`),
          entry.venue && t('manage.inbox.venueLine', { name: entry.venue.name, trust: t(`manage.inbox.trust.${entry.venue.trust}`) }),
          t(`manage.inbox.waited.${w.key}`, { count: w.count }),
        )}
      </ThemedText>
      {entry.venue ? <Button variant="plain" icon="store" label={t('manage.inbox.toVenue')} onPress={() => router.push(`/manage/admin/organizer/${entry.venue!.id}` as Href)} /> : null}
    </View>
  );
}

/**
 * The open card of an inbox entry. Opening claims it (renewed while open, released on close); held by another admin,
 * it says who and offers "Übernehmen", and the decision waits until then.
 */
export function InboxCard(props: Props & { clock: number }) {
  const { entry, clock } = props;
  const claim = useClaim(entry.key);
  const locked = claim.held;
  let body: ReactNode;
  const p = { ...props, locked };
  switch (entry.kind) {
    case 'event':
    case 'deal':
    case 'series':
      body = entry.lane === 'look' ? <Look {...p} entry={entry} /> : <Review {...p} entry={entry} />;
      break;
    case 'placeChange':
      body = <Review {...p} entry={entry} />;
      break;
    case 'awareness':
      body = <Awareness {...p} entry={entry} />;
      break;
    case 'join':
    case 'claim':
      body = <Request {...p} entry={entry} />;
      break;
    case 'report':
      body = <Report {...p} entry={entry} />;
      break;
    case 'thread':
      body = <Conversation {...p} entry={entry} />;
      break;
    case 'mail':
      body = <Mail {...p} entry={entry} />;
      break;
  }
  return (
    <View style={{ gap: space.md }}>
      <Head entry={entry} clock={clock} />
      {locked ? (
        <Appear>
          <InfoCard
            icon="person"
            title={t('manage.inbox.heldBy', { name: claim.heldBy ?? t('manage.inbox.someone') })}
            body={t('manage.inbox.heldBody')}
            action={{ label: t('manage.inbox.takeOver'), onPress: claim.takeOver }}
          />
        </Appear>
      ) : null}
      {body}
    </View>
  );
}
