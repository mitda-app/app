import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { CITY_TZ, DAY, localDate } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { ListRow, Section, type BadgeSpec } from '@/components/form';
import { Media } from '@/components/media';
import { Appear, useFadeThrough } from '@/components/motion';
import { pageBottom, pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { ScreenTitle } from '@/components/screen-title';
import { Segmented } from '@/components/segmented';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { colors, manageLayout, radius, space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { countText, formatDay, formatDayMonth, formatTime } from '@/utils/format';

import { dayName } from '../thread/model';
import { useRowAction } from './actions';
import { itemPage } from './inbox/pages';
import { AdminScreen, ListSkeleton, MoreRow, StaggerRow, Thumb, ThumbIcon, useShown, useWide } from './panes';
import { AdminChat, threadHref, type ThreadTarget } from './thread';

type Filter = 'open' | 'all' | 'mail';
type Row = FunctionReturnType<typeof api.threads.adminList>[number];
type Talk = FunctionReturnType<typeof api.threads.adminGet>;

const FILTERS: readonly Filter[] = ['open', 'all', 'mail'];
// A snippet is two lines or so of a phone's row: the rest is in the chat.
const SNIPPET = 70;
// A column of the desk, as in ./panes.tsx: the page's padding and room at the end, without its width cap.
const column = { padding: pageContent.padding, paddingBottom: pageBottom, gap: pageContent.gap } as const;
const divider = { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator } as const;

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

function tags(row: Row): BadgeSpec[] {
  return [
    row.last?.via === 'mail' && t('manage.talk.tag.mail'),
    !!row.last?.files && t('manage.talk.tag.files', { count: row.last.files }),
    row.email && t('manage.talk.tag.noPlace'),
    row.requestId && t('manage.talk.tag.request'),
  ]
    .filter((l): l is string => !!l)
    .map((label) => ({ label, tone: 'muted' }));
}

/** The phone's chat page opens a venue's or a request's conversation by what it belongs to, a mail contact's by its id. */
const targetOf = (row: Row): ThreadTarget => (row.organizerId ? { organizerId: row.organizerId } : row.requestId ? { requestId: row.requestId } : { threadId: row._id });

function Picture({ image, seed, email, request }: { image: string | null; seed: string; email?: string; request?: boolean }) {
  if (email) return <ThumbIcon icon="mail" />;
  if (request && !image) return <ThumbIcon icon="store" />;
  return <Thumb image={image} kind="place" seed={seed} />;
}

/**
 * One conversation: picture, the name with when beside it (as Messages and the mock-up), who wrote what, tags. Open ones carry the dot. Phone: swipe left is
 * "Erledigt" on an open one, swipe right "Ungelesen" on a read one; a long press (and screen readers' action) does the
 * same, so the swipe is never the only way.
 */
function TalkRow({ row, now, selected, onOpen, onDone, onUnread }: { row: Row; now: number; selected?: boolean; onOpen: (row: Row) => void; onDone: (row: Row) => void; onUnread: (row: Row) => void }) {
  const open = row.adminUnread > 0;
  const when = stamp(row.lastAt, now);
  const text = snippet(row.last);
  const item = (
    <ListRow
      accessibilityLabel={[open && t('manage.talk.unreadLabel'), row.name, when, text].filter(Boolean).join(', ')}
      leading={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {/* The dot keeps its place on a read row, so the pictures line up (as ../activity.tsx). */}
          <View style={{ width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: open ? colors.label : 'transparent' }} />
          <Picture image={row.image} seed={row.organizerId ?? row._id} email={row.email} request={!!row.requestId} />
        </View>
      }
      above={
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <ThemedText variant="headline" numberOfLines={1} style={{ flex: 1 }}>
            {row.name}
          </ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
            {when}
          </ThemedText>
        </View>
      }
      subtitle={text}
      badges={tags(row)}
      selected={selected}
      // At the desk the open row is filled: no chevron, the chat is beside it.
      accessory={selected === undefined ? undefined : null}
      onPress={() => onOpen(row)}
      longPress={open ? { label: t('manage.talk.done'), onPress: () => onDone(row) } : { label: t('manage.talk.markUnread'), onPress: () => onUnread(row) }}
    />
  );
  return open ? (
    <SwipeAction edge="end" icon="checked" label={t('manage.talk.done')} onAction={() => onDone(row)}>
      {item}
    </SwipeAction>
  ) : (
    <SwipeAction edge="start" icon="undo" label={t('manage.talk.markUnread')} onAction={() => onUnread(row)}>
      {item}
    </SwipeAction>
  );
}

/** The rows of one filter, the first `LIST_STEP` mounted. Keyed by the filter, so another one starts at the top. */
function Rows({ rows, now, selected, ...on }: { rows: Row[]; now: number; selected?: string; onOpen: (row: Row) => void; onDone: (row: Row) => void; onUnread: (row: Row) => void }) {
  const { shown, rest, more } = useShown(rows);
  return (
    <Section>
      {shown.map((r, i) => (
        <StaggerRow key={r._id} index={i}>
          <TalkRow row={r} now={now} selected={selected === undefined ? undefined : r._id === selected} {...on} />
        </StaggerRow>
      ))}
      {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
    </Section>
  );
}

/** Desk: the chat's title row: the picture, the name, who our answer reaches, and "Erledigt" (or "Ungelesen" once read). */
function Head({ data, open, done, onUnread }: { data: Talk; open: boolean; done: () => void; onUnread: () => void }) {
  const reach = data.email
    ? t('manage.talk.reach.contact', { email: data.email })
    : [data.requestId && t('manage.talk.reach.request'), t(`manage.talk.reach.${data.reach}`)].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }}>
      <Picture image={data.venue?.image ?? null} seed={data.organizerId ?? data.thread?._id ?? ''} email={data.email} request={!!data.requestId} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="headline" numberOfLines={1}>
          {data.name}
        </ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
          {reach}
        </ThemedText>
      </View>
      {open ? <Button variant="tonal" icon="checked" label={t('manage.talk.done')} onPress={done} /> : <Button variant="plain" icon="undo" label={t('manage.talk.markUnread')} onPress={onUnread} />}
    </View>
  );
}

/** Desk: what we need while answering, beside the chat: the place, its team and how each is reached, the way to its page. */
function Side({ threadId }: { threadId: string }) {
  // The chat's own subscription (the same arguments): nothing is asked twice.
  const data = useQuery(api.threads.adminGet, { threadId });
  if (!data) return <ListSkeleton rows={3} />;
  return (
    <Appear style={{ gap: pageContent.gap }}>
      {data.email ? null : (
        <View style={{ borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
          <Media image={data.venue?.image ?? null} kind="place" seed={data.organizerId ?? threadId} categories={[]} />
        </View>
      )}
      <ThemedText variant="title" accessibilityRole="header" aria-level={2}>
        {data.name}
      </ThemedText>
      {data.members.length > 0 ? (
        <Section title={t('manage.talk.team')}>
          {data.members.map((m, i) => {
            const name = m.name || t<string>('manage.talk.noName');
            return (
              <ListRow
                key={m.userId ?? String(i)}
                leading={<AvatarStack names={[name]} />}
                title={name}
                subtitle={[t(`manage.talk.role.${m.role}`, { defaultValue: m.role }), t(`manage.talk.member.${m.mail ? 'mail' : 'app'}`)].join(' · ')}
              />
            );
          })}
        </Section>
      ) : data.organizerId ? (
        <Section title={t('manage.talk.team')}>
          <ListRow icon="group" title={t('manage.talk.noTeam')} />
        </Section>
      ) : null}
      {data.organizerId ? (
        <Button variant="tonal" icon="store" label={t('manage.talk.openPlace')} href={`/manage/admin/organizer/${data.organizerId}` as Href} style={{ alignSelf: 'flex-start' }} />
      ) : data.requestId ? (
        <Button variant="tonal" icon="inbox" label={t('manage.talk.openRequest')} href={itemPage(`request:${data.requestId}`)} style={{ alignSelf: 'flex-start' }} />
      ) : null}
    </Appear>
  );
}

/**
 * "Gespräche" (docs/design/mockups/chat-rework.html, desk and phone): every conversation, newest first, filtered to the
 * open ones (a venue wrote and nobody answered or marked it done), all, or the mails of people without a place.
 * Phone: the list; a row pushes the chat page (./thread.tsx `threadHref`). Wide web: list | chat | the place, the open
 * conversation in the address (`?c=<threadId>`), so reload and back keep it; "Erledigt" on the open filter moves on.
 */
export function AdminTalk() {
  const router = useRouter();
  const wide = useWide();
  const run = useRowAction();
  const read = useMutation(api.threads.adminRead);
  const { c } = useLocalSearchParams<{ c?: string }>();
  const [filter, setFilter] = useState<Filter>('open');
  const now = useNow();
  const rows = useQuery(api.threads.adminList, { filter });
  // The count on "Offen" while another filter is showing.
  const openRows = useQuery(api.threads.adminList, filter === 'open' ? 'skip' : { filter: 'open' });
  const openCount = (filter === 'open' ? rows : openRows)?.length;
  // Another filter fades through; a fast answer shows no skeleton.
  const { shown, pageStyle, skeletonStyle } = useFadeThrough(rows, filter);

  // Without `?c=` the desk opens the top conversation and keeps it: a new message from another venue moves the list, and
  // a chat keyed by whatever is on top would remount and lose the draft.
  const [first, setFirst] = useState<{ filter: Filter; id: string }>();
  const pinned = first?.filter === filter && rows?.some((r) => r._id === first.id) ? first.id : undefined;
  if (wide && !c && rows?.[0] && !pinned) setFirst({ filter, id: rows[0]._id });
  const selected = wide ? (c ?? pinned ?? shown?.[0]?._id) : undefined;
  const pick = (id: string | undefined) => router.setParams({ c: id });
  const onOpen = (row: Row) => (wide ? pick(row._id) : router.push(threadHref(targetOf(row))));
  const onDone = (row: Row) => void run(() => read({ threadId: row._id, done: true }), t('manage.talk.doneToast'));
  const unread = (id: Id<'threads'>) => void run(() => read({ threadId: id, unread: true }), t('manage.talk.unreadToast'));
  const onUnread = (row: Row) => unread(row._id);
  /** After "Erledigt" at the desk: on the open filter the conversation leaves the list, so the next one opens. */
  const next = (id: string) => {
    if (filter !== 'open' || !shown) return;
    const at = shown.findIndex((r) => r._id === id);
    pick((shown[at + 1] ?? shown[at - 1])?._id);
  };
  const openRow = shown?.find((r) => r._id === selected);
  const newMail = { label: t('manage.talk.newMail.open'), onPress: () => router.push('/manage/admin/mail' as Href) };

  const list = (
    <>
      <Segmented
        options={FILTERS.map((f) => ({ value: f, label: f === 'open' && openCount ? t('manage.talk.filter.openCount', { n: countText(openCount) }) : t(`manage.talk.filter.${f}`) }))}
        value={filter}
        onChange={setFilter}
      />
      {shown ? (
        <Animated.View style={pageStyle}>
          {shown.length === 0 ? (
            <Message icon={filter === 'open' ? 'cheering-blob' : 'calm-blob'} title={t(`manage.talk.empty.${filter}.title`)} body={t(`manage.talk.empty.${filter}.body`)} />
          ) : (
            <Rows key={filter} rows={shown} now={now} selected={selected} onOpen={onOpen} onDone={onDone} onUnread={onUnread} />
          )}
        </Animated.View>
      ) : (
        <Animated.View style={skeletonStyle}>
          <ListSkeleton rows={6} />
        </Animated.View>
      )}
    </>
  );

  if (!wide) {
    return (
      <AdminScreen title={t('manage.talk.title')} section="inbox" add={newMail}>
        {list}
      </AdminScreen>
    );
  }
  return (
    <AdminScreen title={t('manage.talk.title')} section="inbox" fill>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <ScrollView style={{ width: manageLayout.list, flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={column}>
          {/* `fill` draws no title of its own, so the desk's "Neue Mail" sits here, where `add` would put it. */}
          <ScreenTitle accessory={<Button icon="add" label={newMail.label} onPress={newMail.onPress} />}>{t('manage.talk.title')}</ScreenTitle>
          {list}
        </ScrollView>
        <View style={[divider, { flex: 1 }]}>
          {selected ? (
            <AdminChat
              key={selected}
              target={{ threadId: selected }}
              wide
              head={(data, done) => <Head data={data} open={openRow ? openRow.adminUnread > 0 : true} done={done} onUnread={() => data.thread && unread(data.thread._id)} />}
              onDone={() => next(selected)}
            />
          ) : shown ? (
            <View style={column}>
              <Message icon="calm-blob" title={t('manage.talk.pickTitle')} body={t('manage.talk.pick')} />
            </View>
          ) : null}
        </View>
        {selected ? (
          <ScrollView style={[divider, { width: manageLayout.list, flexGrow: 0 }]} contentContainerStyle={column}>
            <Side key={selected} threadId={selected} />
          </ScrollView>
        ) : null}
      </View>
    </AdminScreen>
  );
}
