import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { CITY_TZ, DAY, localDate } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ThumbIcon } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Message } from '@/components/screen-state';
import { SwipeAction } from '@/components/swipe-action';
import { Thumb } from '@/components/thumb';
import { colors, space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { formatDay, formatDayMonth, formatTime } from '@/utils/format';

import { dayName } from '../thread/model';
import { itemPage } from './inbox/pages';
import { ItemList, type Item } from './list';
import { AdminScreen, ListSkeleton, PaneHead, useSelection, useDesk, type PaneProps } from './panes';
import { Connected } from './thing';
import { AdminChat } from './thread';

type Row = FunctionReturnType<typeof api.threads.adminList>[number];
type Talk = FunctionReturnType<typeof api.threads.adminGet>;

// A snippet is two lines or so of a phone's row: the rest is in the chat.
const SNIPPET = 70;

/** When the last message came: the clock today, "Gestern", the weekday within the week, else the date. */
function stamp(ms: number, now: number) {
  const name = dayName(localDate(ms, CITY_TZ), now, CITY_TZ);
  if (name === 'today') return formatTime(ms);
  if (name === 'yesterday') return t('manage.threads.yesterday');
  return now - ms < 6 * DAY ? formatDay(ms) : formatDayMonth(ms);
}

/** "Marie: So sieht die Bühne …": who wrote last and the start of it (photos only: the server says "Ein Foto"). */
function snippet(last: Row['last']) {
  if (!last) return t('manage.talk.noMessages');
  const line = last.author ? `${last.author}: ${last.text}` : last.text;
  return line.length > SNIPPET ? `${line.slice(0, SNIPPET - 1).trimEnd()}…` : line;
}

function Picture({ image, seed, email, request, small }: { image: string | null; seed: string; email?: string; request?: boolean; small?: boolean }) {
  if (email) return <ThumbIcon icon="mail" small={small} />;
  if (request && !image) return <ThumbIcon icon="store" small={small} />;
  return <Thumb image={image} kind="place" seed={seed} small={small} />;
}

/** The head of an opened conversation: the picture, the name, who our answer reaches, "Erledigt" (or "Wieder offen"), and what it hangs together with. */
function Head({ data, onDone, onUnread }: { data: Talk; onDone: () => void; onUnread: () => void }) {
  const reach = data.email
    ? t('manage.talk.reach.contact', { email: data.email })
    : [data.requestId && t('manage.talk.reach.request'), t(`manage.talk.reach.${data.reach}`)].filter(Boolean).join(' · ');
  const open = (data.thread?.unread ?? 0) > 0;
  return (
    <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator, gap: space.md, paddingBottom: space.md }}>
      <View style={{ paddingHorizontal: space.lg }}>
        <PaneHead
          leading={<Picture image={data.venue?.image ?? null} seed={data.organizerId ?? data.thread?._id ?? ''} email={data.email} request={!!data.requestId} />}
          title={data.name}
          line={reach}
          menu={open ? <Button variant="tonal" icon="checked" label={t('manage.talk.done')} onPress={onDone} /> : <IconButton icon="undo" variant="plain" label={t('manage.talk.markUnread')} onPress={onUnread} />}
        />
      </View>
      {data.thread ? <Connected thing={{ kind: 'thread', id: data.thread._id }} strip /> : null}
      {/* A request is no thing of ours yet: it is decided in the Eingang. */}
      {data.requestId ? <Button variant="plain" icon="inbox" label={t('manage.talk.openRequest')} href={itemPage(`request:${data.requestId}`)} style={{ alignSelf: 'flex-start', marginHorizontal: space.sm }} /> : null}
    </View>
  );
}

/** One conversation: its head, the messages, the bar to answer. It scrolls by itself (./panes.tsx `Panel`, ./things.tsx). */
export function TalkPane({ id, done, onDone }: PaneProps & { onDone?: () => void }) {
  const wide = useDesk();
  const run = useRowAction();
  const read = useMutation(api.threads.adminRead);
  return (
    <AdminChat
      target={{ threadId: id }}
      wide={wide}
      head={(data, finish) => <Head data={data} onDone={finish} onUnread={() => void run(() => read({ threadId: id as Id<'threads'>, unread: true }), t('manage.talk.unreadToast'))} />}
      onDone={onDone ?? (() => done(true))}
    />
  );
}

const path = (id: string) => `/manage/admin/thing?at=${encodeURIComponent(`thread:${id}`)}`;

/**
 * "Nachrichten" (docs/design/mockups/admin-rework-5.html): every conversation, the open ones first (somebody wrote and
 * nobody answered or marked it done). A row opens the chat, beside the list at the desk; "Erledigt" goes on to the next
 * open one. Phone: swipe left is "Erledigt" on an open one, swipe right "Wieder offen" on a read one; both are buttons in
 * the chat too.
 */
export function AdminTalk() {
  const router = useRouter();
  const run = useRowAction();
  const read = useMutation(api.threads.adminRead);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { selected, open, swap, done } = useSelection(id, path);
  const now = useNow();
  const rows = useQuery(api.threads.adminList, { filter: 'all' });
  // A read answer to an old mail can fall out of the newest 200; an open one never does.
  const waiting = useQuery(api.threads.adminList, { filter: 'open' });
  const all = rows && waiting && [...waiting, ...rows.filter((r) => !waiting.some((w) => w._id === r._id))];
  const next = () => {
    const to = waiting?.find((r) => r._id !== selected);
    return to ? swap(to._id) : done(true);
  };
  const item = (row: Row): Item => {
    const isOpen = row.adminUnread > 0;
    const finish = () => void run(() => read({ threadId: row._id, done: true }), t('manage.talk.doneToast'));
    const reopen = () => void run(() => read({ threadId: row._id, unread: true }), t('manage.talk.unreadToast'));
    return {
      key: row._id,
      lead: (small) => <Picture image={row.image} seed={row.organizerId ?? row._id} email={row.email} request={!!row.requestId} small={small} />,
      title: row.name,
      line: snippet(row.last),
      with: [row.organizerId && { kind: 'venue', id: row.organizerId, title: row.name, image: row.image }],
      when: stamp(row.lastAt, now),
      at: row.lastAt,
      badge: isOpen ? { label: t('manage.talk.filter.open'), tone: 'wait' } : row.requestId || row.email ? { label: t(row.email ? 'manage.talk.tag.noPlace' : 'manage.talk.tag.request'), tone: 'muted' } : null,
      tags: [row.email ? 'mail' : '', row.last?.files ? 'files' : ''],
      onPress: () => open(row._id),
      wrap: (content) => (
        <SwipeAction edge={isOpen ? 'end' : 'start'} icon={isOpen ? 'checked' : 'undo'} label={t(isOpen ? 'manage.talk.done' : 'manage.talk.markUnread')} onAction={isOpen ? finish : reopen}>
          {content}
        </SwipeAction>
      ),
    };
  };
  return (
    <AdminScreen
      title={t('manage.talk.title')}
      section="talk"
      add={{ label: t('manage.talk.newMail.open'), onPress: () => router.push('/manage/admin/mail' as Href) }}
      thing={selected ? { kind: 'thread', id: selected } : undefined}
      detail={selected ? <TalkPane key={selected} id={selected} swap={swap} done={done} onDone={next} /> : null}>
      {!all ? (
        <ListSkeleton rows={6} />
      ) : (
        <ItemList filters={[{ tag: 'mail', label: t('manage.talk.filter.mail') }, { tag: 'files', label: t('manage.thing.files') }]} selected={selected} empty={<Message icon="calm-blob" title={t('manage.talk.empty.all.title')} body={t('manage.talk.empty.all.body')} />} items={all.map(item)} />
      )}
    </AdminScreen>
  );
}
