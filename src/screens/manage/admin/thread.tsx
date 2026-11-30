import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { Composer, ThreadView, useThreadPages } from '../thread/view';
import { useRowAction } from './actions';
import { VenueFilter } from './panes';
import { SavedReplies } from './replies';

/** Which conversation: a venue's, a requester's (not a venue yet), or one by id. Exactly one. */
export type ThreadTarget = { organizerId: string } | { requestId: string } | { threadId: string };
/** The item a new message is about (an inbox card's): attached to what the admin writes. */
export type ThreadAbout = { kind: 'event' | 'deal' | 'series' | 'place' | 'request'; id: string; title: string };

type AdminPage = FunctionReturnType<typeof api.threads.adminGet>;

// An inbox card shows the end of the conversation, enough to answer.
const COMPACT = 3;

/**
 * A conversation with a venue, for admins: the messages, the composer (with saved replies), and how the venue is
 * reached. Sits inside a page or a card, so it brings no screen frame and does not scroll by itself.
 * `compact`: the last few messages and the composer only (an inbox card). `onSent`: after the admin's message went out.
 * Opening it in full marks it read; a compact card does not (answering reads it, convex/threads.ts `adminPost`).
 */
export function AdminThread({ target, about, compact, onSent }: { target: ThreadTarget; about?: ThreadAbout; compact?: boolean; onSent?: () => void }) {
  const pages = useThreadPages<AdminPage>(api.threads.adminGet, target);
  const send = useMutation(api.threads.adminSend);
  const read = useMutation(api.threads.adminRead);
  const [now] = useState(() => Date.now());
  const data = pages.first;
  // A mail contact that turns out to be a venue: its conversation can be filed there.
  const movable = !!data?.email && !data.organizerId && !!data.thread;
  const organizers = useQuery(api.admin.organizers, movable ? {} : 'skip');
  const move = useMutation(api.threads.adminMove);
  const act = useRowAction();
  const [venue, setVenue] = useState<Id<'organizers'>>();
  const threadId = data?.thread?._id;
  const unread = data?.thread?.unread ?? 0;

  // Only the venue's own page marks it read by being open. In the inbox a conversation stays until it is answered or
  // marked done there: opening a card (wide web opens the first one by itself) must not make it vanish.
  const onVenuePage = !compact && !!data?.organizerId;
  useEffect(() => {
    if (onVenuePage && threadId && unread > 0) read({ threadId }).catch(() => {});
  }, [onVenuePage, threadId, unread, read]);

  if (!data) {
    return (
      <View style={{ gap: space.md }}>
        <Skeleton height={space.xxxl} />
        <Skeleton height={space.xxxl * 2} />
      </View>
    );
  }

  const org = data.organizerId as string | undefined;
  const messages = compact ? pages.messages.slice(-COMPACT) : pages.messages;
  const reach = data.email
    ? t('manage.threads.reachContact', { email: data.email })
    : data.reach === 'mail' ? t('manage.threads.reachMail') : t(data.requestId ? 'manage.threads.reachAppRequest' : 'manage.threads.reachApp');
  const note = (
    <View style={{ gap: space.xxs }}>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {reach}
      </ThemedText>
      {data.replyByMail ? null : (
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('manage.threads.appOnly')}
        </ThemedText>
      )}
    </View>
  );

  return (
    <View style={{ gap: space.lg }}>
      <ThreadView
        messages={messages}
        viewer="admin"
        name={data.name}
        org={org}
        now={now}
        more={!compact && pages.more}
        loadingMore={pages.loadingMore}
        onMore={pages.loadMore}
        empty={
          <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
            {data.name ? t('manage.threads.adminEmpty', { name: data.name }) : t('manage.threads.adminEmptyNoName')}
          </ThemedText>
        }
      />
      {compact && org ? (
        <Button variant="plain" tone="secondaryLabel" label={t('manage.threads.whole')} href={`/manage/admin/organizer/${org}?tab=talk` as Href} style={{ alignSelf: 'flex-start' }} />
      ) : null}
      {movable ? (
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
                  onConfirm: () => void act(() => move({ threadId, organizerId: to._id }), t('manage.threads.moved', { name: to.name })).then((ok) => ok && onSent?.()),
                });
              }}
            />
          </View>
        </View>
      ) : null}
      <Composer
        tonal
        placeholder={data.name ? t('manage.threads.adminPlaceholder', { name: data.name }) : t('manage.threads.placeholder')}
        about={about}
        note={note}
        replies={(put) => <SavedReplies kind="message" fill={{ venue: data.name || undefined, title: about?.title }} onPick={put} />}
        // The same target as the read: the server creates the conversation on the first message.
        send={(body, a) => send({ ...target, body, about: a })}
        onSent={onSent}
      />
    </View>
  );
}
