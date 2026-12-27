// The inbox's pushed pages (docs/tech/ADMIN.md "Inbox"): an entry's own page on a phone (the list never opens a tile
// between its rows), and the two surfaces with fields that a tile leads to: the answer to a conversation and the pin
// and visibility of a venue about to be accepted.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { Section, SwitchRow } from '@/components/form';
import type { LatLng } from '@/components/pin-picker';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

import { NotFound } from '../../page';
import { AdminScreen, DetailTitle, ListSkeleton, Submit, useWide } from '../panes';
import { PinField } from '../pin';
import { AdminChat, type ThreadAbout } from '../thread';
import { accepted, InboxCard } from './cards';
import { heldNow, inView, useDecisions, useInbox, waitingFrom, type Entry, type EntryOf } from './decide';
import { nextKey, viewLane } from './logic';
import { aboutOf, kindOf } from './row';
import { Progress, Stamp } from './stamp';

const LIST = '/manage/admin/inbox' as Href;
const noKeys = () => {};

/** An entry's page, under the same filter as the list it was opened from (what comes next follows it). */
export const itemPage = (key: string, lane?: string, venue?: string) => ({ pathname: '/manage/admin/item', params: { entry: key, ...(lane && { lane }), ...(venue && { venue }) } }) as unknown as Href;

/** Back to the list; a page opened by a link has nothing below it. */
function useBack() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(LIST));
}

/** The entry `key` names, kept while a decision takes it out of the list (optimistic) and this page is still up. */
function useEntry(all: Entry[], key: string | undefined) {
  const found = all.find((e) => e.key === key);
  const [kept, setKept] = useState(found);
  if (found && found !== kept) setKept(found);
  return { found, kept: kept?.key === key ? kept : undefined };
}

/**
 * /manage/admin/item?entry=…(&lane=&venue=): one entry on a phone, its tile and its decisions. A decision moves on to the
 * next free entry of the same filter in place of this page (back is the list), or back to the list after the last one.
 * An entry that went while it was open (another admin, or its own page: the answer, the form) says so and offers the next.
 */
export function AdminInboxItem({ entryKey, lane: laneParam, venue }: { entryKey?: string; lane?: string; venue?: string }) {
  const router = useRouter();
  const back = useBack();
  const lane = viewLane(laneParam);
  // The finds only where this view can show one.
  const { ready, all, later, complete, claims, open } = useInbox({ finds: !!entryKey?.startsWith('find:') || (!venue && (lane === 'all' || lane === 'find' || lane === 'complete')) });
  const clock = useNow();
  // `later`: a search hit behind the first questions opens here too.
  const { found, kept } = useEntry([...(lane === 'complete' ? complete : []), ...all, ...later], entryKey);
  // The key this page decided: its tile stays while the next page comes in.
  const [left, setLeft] = useState<string>();
  const entry = found ?? (left === entryKey ? kept : undefined);
  const about = entry && aboutOf(entry);
  const held = heldNow(claims, clock);
  const free = inView({ all, complete }, lane, venue).filter((e) => !held.has(e.key) || e.key === entryKey).map((e) => e.key);
  const next = entryKey ? nextKey(free, entryKey) : free[0];
  const go = () => (next ? router.replace(itemPage(next, laneParam, venue)) : back());
  // How many items of this venue wait in review: "Alle von … freigeben" on the tile from 2.
  const bulk = entry?.venue ? waitingFrom(all, entry.venue.id) : 0;

  return (
    <AdminScreen title={entry ? kindOf(entry) : t('manage.inbox.title')} section="inbox" opened thing={about && { kind: about.kind, id: about.id }} progress={<Progress open={open} />} over={<Stamp />}>
      {entry ? (
        <InboxCard
          key={entry.key}
          entry={entry}
          clock={clock}
          bulk={bulk}
          wide={false}
          onDecided={() => {
            setLeft(entry.key);
            go();
          }}
          onBack={(key) => router.navigate(itemPage(key, laneParam, venue))}
          onKeys={noKeys}
        />
      ) : !ready ? (
        <ListSkeleton rows={3} />
      ) : (
        <Message icon="cheering-blob" title={t('manage.inbox.goneTitle')} body={t('manage.inbox.goneBody')} action={{ label: t(next ? 'manage.inbox.goNext' : 'manage.inbox.toList'), onPress: go }} />
      )}
    </AdminScreen>
  );
}

/**
 * /manage/admin/thread?organizerId= | requestId= | threadId=(&aboutKind=&aboutId=&aboutTitle=): a conversation as a chat,
 * where it is read whole and answered (the phone's way in from the inbox, the conversations and a venue's page). It
 * stays open after an answer, for a follow-up; "Erledigt" goes back.
 */
export function AdminInboxThread({ organizerId, requestId, threadId, about }: { organizerId?: string; requestId?: string; threadId?: string; about?: ThreadAbout }) {
  const back = useBack();
  const wide = useWide();
  const target = organizerId ? { organizerId } : requestId ? { requestId } : threadId ? { threadId } : null;
  if (!target) {
    return (
      <AdminScreen title={t('manage.talk.title')} section="inbox">
        <NotFound back={t('manage.inbox.title')} onBack={back} />
      </AdminScreen>
    );
  }
  return (
    <AdminScreen title={t('manage.talk.title')} section="inbox" fill>
      <AdminChat target={target} about={about} wide={wide} onDone={back} />
    </AdminScreen>
  );
}

/** /manage/admin/accept?entry=request:<id>: the pin and the visibility of a venue, set before it is accepted. */
export function AdminInboxAccept({ entryKey }: { entryKey?: string }) {
  const back = useBack();
  const { ready, all } = useInbox({ finds: false });
  const { found, kept } = useEntry(all, entryKey);
  const entry = found ?? kept;
  return (
    <AdminScreen title={t('manage.inbox.accept')} section="inbox">
      {entry && (entry.kind === 'join' || entry.kind === 'claim') ? (
        <AcceptForm key={entry.key} entry={entry} onDone={back} />
      ) : ready ? (
        <NotFound back={t('manage.inbox.title')} onBack={back} />
      ) : (
        <ListSkeleton rows={3} />
      )}
    </AdminScreen>
  );
}

function AcceptForm({ entry, onDone }: { entry: EntryOf<'join' | 'claim'>; onDone: () => void }) {
  const { approveRequest } = useDecisions();
  const { busy, error, run } = useRun();
  const r = entry.card;
  const join = r.kind === 'join';
  const [pin, setPin] = useState<LatLng | null>(r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null);
  const [moved, setMoved] = useState(false);
  const [publish, setPublish] = useState(r.located);
  // A claim keeps the listing's pin unless it was moved; a join always sends the one it shows.
  const at = join || moved ? (pin ?? {}) : {};
  const submit = async () => {
    if (await run(() => approveRequest({ requestId: r._id, ...at, ...(join && { publish }) }), accepted(r, false))) onDone();
  };
  return (
    <>
      <DetailTitle>{r.venueName}</DetailTitle>
      <Section title={t('manage.inbox.cell.pin')} footer={join ? t(r.located ? 'manage.inbox.pinLocated' : 'manage.inbox.pinGuessed') : undefined}>
        <PinField
          value={pin}
          onChange={(next) => {
            setPin(next);
            setMoved(true);
          }}
          address={r.address}
        />
      </Section>
      {join ? (
        <Section footer={t('manage.inbox.publishHint')}>
          <SwitchRow label={t('manage.inbox.publishNow')} value={publish} onValueChange={setPublish} />
        </Section>
      ) : null}
      {join && !publish ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
          {t('manage.admin.joinNext')}
        </ThemedText>
      ) : null}
      <Submit icon="check" label={t('manage.inbox.accept')} busy={busy} error={error} onPress={submit} />
    </>
  );
}
