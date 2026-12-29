import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Appear } from '@/components/motion';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { space, radius } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { Attached, ChatFrame, DraftBar, ThreadView, useDraft, useThreadPages } from '../thread/view';
import { openChatSheet } from './chat-sheet';
import { VenueFilter } from './panes';
import { useOpenThing } from './thing';

/** Which conversation: a venue's, a requester's (not a venue yet), or one by id. Exactly one. */
type ThreadTarget = { organizerId: string } | { requestId: string } | { threadId: string };
/** The item a new message is about (an inbox card's): attached to what the admin writes. */
export type ThreadAbout = { kind: 'event' | 'deal' | 'series' | 'place' | 'request'; id: string; title: string };

type AdminPage = FunctionReturnType<typeof api.threads.adminGet>;

// A tile shows the end of the conversation, enough to know what to answer.
const COMPACT = 3;
/** Who our message reaches, in the field's placeholder as Messages names its channel: "exit Sachsen · App und Mail". */
function placeholderOf(data: AdminPage | undefined) {
  if (!data) return t('manage.threads.placeholder');
  const reach = t(data.email ? 'manage.threads.reachShort.contact' : data.reach === 'mail' ? 'manage.threads.reachShort.mail' : 'manage.threads.reachShort.app');
  return data.name ? `${data.name} · ${reach}` : reach;
}

/** Who our message reaches and how, in full: the note at the start of the conversation. */
function reachOf(data: AdminPage) {
  if (data.email) return t('manage.threads.reachContact', { email: data.email });
  if (data.reach === 'mail') return t('manage.threads.reachMail');
  return t(data.requestId ? 'manage.threads.reachAppRequest' : 'manage.threads.reachApp');
}

/** A mail contact that turns out to be a venue: its conversation can be filed there. */
function MoveTo({ data, onMoved }: { data: AdminPage; onMoved?: () => void }) {
  const organizers = useQuery(api.admin.organizers, {});
  const move = useMutation(api.threads.adminMove);
  const act = useRowAction();
  const [venue, setVenue] = useState<Id<'organizers'>>();
  return (
    <View style={{ gap: space.sm }}>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {t('manage.threads.moveHint')}
      </ThemedText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
        <VenueFilter organizers={organizers} value={venue} onChange={setVenue} />
        <Button
          variant="tonal"
          label={t('manage.threads.move')}
          disabled={!venue}
          onPress={() => {
            const to = organizers?.find((o) => o._id === venue);
            const threadId = data.thread?._id;
            if (!to || !threadId) return;
            confirm({
              title: t('manage.threads.moveTitle', { name: to.name }),
              body: t('manage.threads.moveBody', { email: data.email }),
              action: t('manage.threads.move'),
              destructive: false,
              onConfirm: () => void act(() => move({ threadId, organizerId: to._id }), t('manage.threads.moved', { name: to.name })).then((ok) => ok && onMoved?.()),
            });
          }}
        />
      </View>
    </View>
  );
}

/**
 * A conversation for admins as a chat (docs/tech/ADMIN.md "Conversations"): the messages, the line saying who our
 * answer reaches, and the pinned bar with photos (a venue's conversation), saved replies and answer buttons. It fills
 * its screen or pane: it brings the scrolling and the bar, never a frame. Opening it reads nothing: a conversation
 * stays open until it is answered or "Erledigt". `wide`: at the desk. `head`: over the messages (the desk's title row).
 * `onSent`: after our message went out; `onDone`: after "Erledigt" (and after a contact was filed under a venue).
 */
export function AdminChat({ target, about, wide, head, onSent, onDone }: { target: ThreadTarget; about?: ThreadAbout; wide?: boolean; head?: (data: AdminPage, done: () => void) => ReactNode; onSent?: () => void; onDone?: () => void }) {
  const pages = useThreadPages<AdminPage>(api.threads.adminGet, target);
  const send = useMutation(api.threads.adminSend);
  const read = useMutation(api.threads.adminRead);
  const uploadUrl = useMutation(api.manage.generateImageUploadUrl);
  const run = useRowAction();
  const now = useNow();
  const [attached, setAttached] = useState<{ for?: string; about?: ThreadAbout }>({ for: about?.id, about });
  // The attached item follows the caller's (another inbox card) until it is taken off or sent.
  if (attached.for !== about?.id) setAttached({ for: about?.id, about });
  const [choices, setChoices] = useState<string[]>([]);
  const [plainSet, setPlain] = useState<boolean>();
  const data = pages.first;
  // Only where our answer goes out by mail; someone who mailed us gets a plain letter unless switched off.
  const plain = data?.reach === 'mail' && (plainSet ?? !!data.email);
  const org = data?.organizerId as string | undefined;
  const draft = useDraft({
    // The same target as the read: the server creates the conversation on the first message.
    send: (body, photos) => send({ ...target, body, about: attached.about, ...(photos.length > 0 && { photos }), ...(choices.length > 0 && { choices }), ...(plain && { plain }) }),
    uploadUrl: org ? () => uploadUrl({ organizerId: org }) : undefined,
    onSent: () => {
      setAttached((a) => ({ ...a, about: undefined }));
      setChoices([]);
      onSent?.();
    },
  });
  const done = () => {
    const threadId = data?.thread?._id;
    if (!threadId) return onDone?.();
    void run(() => read({ threadId, done: true }), t('manage.inbox.threadDoneToast')).then((ok) => ok && onDone?.());
  };

  const movable = !!data?.email && !data.organizerId && !!data.thread;
  const placeholder = placeholderOf(data);

  return (
    <>
      {data && head ? head(data, done) : null}
      <ChatFrame
        tabBar={!wide}
        bar={
          <DraftBar
            draft={draft}
            placeholder={placeholder}
            tools={[
              { title: t('manage.threads.replies.pick'), icon: 'replies', onPress: () => openChatSheet({ kind: 'replies', fill: { venue: data?.name || undefined, title: attached.about?.title }, onPick: draft.put }) },
              { title: t('manage.threads.choices.title'), icon: 'checked', onPress: () => openChatSheet({ kind: 'choices', value: choices, onDone: setChoices }) },
              ...(data?.reach === 'mail' ? [{ title: t(plain ? 'manage.threads.plain.off' : 'manage.threads.plain.on'), icon: 'mail' as const, onPress: () => setPlain(!plain) }] : []),
            ]}
            top={
              attached.about || choices.length > 0 || plain ? (
                <View style={{ gap: space.sm }}>
                  {attached.about ? <Attached about={attached.about} onDetach={() => setAttached((a) => ({ ...a, about: undefined }))} /> : null}
                  {plain ? (
                    // What the mail will look like; a tap goes back to the branded one.
                    <View style={{ flexDirection: 'row' }}>
                      <Chip label={t('manage.threads.plain.chip')} selected onPress={() => setPlain(false)} />
                    </View>
                  ) : null}
                  {choices.length > 0 ? (
                    // The answer buttons going with this message, named like the attached item above them; a tap takes one off.
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                      <ThemedText variant="caption" tone="secondaryLabel">
                        {t('manage.threads.choices.with')}
                      </ThemedText>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: space.sm }}>
                        {choices.map((c) => (
                          <Chip key={c} label={c} selected onPress={() => setChoices(choices.filter((x) => x !== c))} />
                        ))}
                      </ScrollView>
                    </View>
                  ) : null}
                </View>
              ) : undefined
            }
          />
        }>
        {!data ? (
          <View style={{ gap: space.md }}>
            <Skeleton width="58%" height={space.xxxl} corner={radius.xl} />
            <View style={{ alignItems: 'flex-end' }}>
              <Skeleton width="72%" height={space.xxxl * 2} corner={radius.xl} row={1} />
            </View>
          </View>
        ) : (
          <View style={{ gap: space.lg }}>
            {movable ? <MoveTo data={data} onMoved={onDone} /> : null}
            {/* This address belongs to a Place we are winning: the way to its case in Akquise. */}
            {data.outreach ? <Button variant="tonal" icon="store" label={t('manage.threads.outreach', { name: data.outreach.name })} href={`/manage/admin/outreach/${data.outreach.placeId}` as Href} style={{ alignSelf: 'center' }} /> : null}
            {pages.more ? null : (
              <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center', paddingHorizontal: space.lg }}>
                {data.replyByMail ? reachOf(data) : `${reachOf(data)} ${t('manage.threads.appOnly')}`}
              </ThemedText>
            )}
            <ThreadView
              messages={pages.messages}
              viewer="admin"
              name={data.name}
              org={org}
              now={now}
              wide={wide}
              more={pages.more}
              loadingMore={pages.loadingMore}
              onMore={pages.loadMore}
              seen={data.thread?.seen}
              empty={
                <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
                  {data.name ? t('manage.threads.adminEmpty', { name: data.name }) : t('manage.threads.adminEmptyNoName')}
                </ThemedText>
              }
            />
          </View>
        )}
      </ChatFrame>
    </>
  );
}

/**
 * The end of a conversation, to read in a tile or on a venue's page: its last few messages and the way to the whole of
 * it, where it is answered. Reads nothing. `bare`: the messages alone, nothing while there are none.
 */
export function ThreadPeek({ target, bare }: { target: ThreadTarget; bare?: boolean }) {
  const router = useRouter();
  const open = useOpenThing();
  const pages = useThreadPages<AdminPage>(api.threads.adminGet, target);
  const now = useNow();
  const data = pages.first;
  if (!data || (bare && pages.messages.length === 0)) return null;
  const end = (
    <ThreadView
      messages={pages.messages.slice(-COMPACT)}
      viewer="admin"
      name={data.name}
      org={data.organizerId as string | undefined}
      now={now}
      seen={bare ? undefined : data.thread?.seen}
      empty={
        <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
          {data.name ? t('manage.threads.adminEmpty', { name: data.name }) : t('manage.threads.adminEmptyNoName')}
        </ThemedText>
      }
    />
  );
  if (bare) return <Appear>{end}</Appear>;
  return (
    <View style={{ gap: space.md }}>
      {end}
      <Button variant="tonal" icon="replies" label={t('manage.threads.open')} onPress={() => (data.thread ? open({ kind: 'thread', id: data.thread._id, title: data.name }) : router.push(threadHref(target)))} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

/** The page where a conversation is read whole and answered (app/manage/admin/(inbox)/thread.tsx). */
export const threadHref = (target: ThreadTarget, about?: ThreadAbout) =>
  ({ pathname: '/manage/admin/thread', params: { ...target, ...(about && { aboutKind: about.kind, aboutId: about.id, aboutTitle: about.title }) } }) as unknown as Href;
