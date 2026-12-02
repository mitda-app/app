import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack } from 'expo-router';
import { use, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { AvatarStack } from '@/components/avatar-stack';
import { Chip } from '@/components/chip';
import { BarInset } from '@/components/message-bar';
import { Appear } from '@/components/motion';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';

import { parseAbout } from './thread/model';
import { Attached, ChatFrame, DraftBar, openChoices, TEAM, ThreadView, useDraft, useThreadPages } from './thread/view';

type VenuePage = FunctionReturnType<typeof api.threads.mine>;

/** Our two faces, beside the close button of a venue's chat on iOS (`VenueMenu` `beside`). */
export const ChatFaces = () => <AvatarStack names={TEAM} size="md" />;

/**
 * The bar's title: "mitda" and who answers how soon, our faces in front of it. On iOS a venue's chat has them beside
 * the close button instead (`ChatFaces`), so the title stays two short lines.
 */
function ChatTitle({ faces }: { faces: boolean }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${t('manage.threads.us')}, ${t('manage.threads.team')}`} style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {faces ? <ChatFaces /> : null}
      {/* Shrinks, so a narrow bar cuts the lines with "…" instead of pushing them under its buttons. */}
      <View style={{ flexShrink: 1, alignItems: faces ? 'flex-start' : 'center' }}>
        <ThemedText variant="label" numberOfLines={1}>
          {t('manage.threads.us')}
        </ThemedText>
        <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
          {t('manage.threads.team')}
        </ThemedText>
      </View>
    </View>
  );
}

/** Where the conversation starts: who reads it. */
function Hello() {
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.sm }}>
      <AvatarStack names={TEAM} size="lg" />
      <ThemedText variant="displaySmall" style={{ textAlign: 'center' }}>
        {t('manage.threads.helloTitle')}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
        {t('manage.threads.helloBody')}
      </ThemedText>
    </View>
  );
}

/** The tap answers over the bar: they scroll from edge to edge of the screen, the first in line with the bar. */
function Choices({ choices, onPick }: { choices: string[]; onPick: (choice: string) => void }) {
  const inset = use(BarInset);
  return (
    <Appear>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t('manage.threads.choicesLabel')}
        style={{ marginHorizontal: -inset }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: inset }}>
        {choices.map((c) => (
          <Chip key={c} label={c} selected={false} onPress={() => onPick(c)} />
        ))}
      </ScrollView>
    </Appear>
  );
}

/**
 * /manage/[org]/messages (`org`) and /manage/join/messages (`request`): the conversation with us from the venue's side
 * (docs/tech/ADMIN.md "Conversations"), as a chat: it opens at the newest message, the bar is pinned above the keyboard.
 * We are Felix and Leon, each message with its writer's picture. Opening it marks it read (a venue; a requester has no
 * read call yet). `about` / `title`: `?about=<kind>:<id>&title=…`, an item the first message is about (a form's
 * "Frage dazu stellen"); a requester's message carries none, and only a venue sends photos.
 */
export function ManageMessages({ org, request, about, title }: { org?: string; request?: string; about?: unknown; title?: unknown }) {
  const pages = useThreadPages<VenuePage>(org ? api.threads.mine : api.threads.forRequest, org ? { organizerId: org } : { requestId: request ?? '' });
  const send = useMutation(api.threads.send);
  const sendForRequest = useMutation(api.threads.sendForRequest);
  const uploadUrl = useMutation(api.manage.generateImageUploadUrl);
  const read = useMutation(api.threads.read);
  const [now] = useState(() => Date.now());
  const [attached, setAttached] = useState(() => (org ? parseAbout(about, title) : undefined));
  const draft = useDraft({
    send: (body, photos) => (org ? send({ organizerId: org, body, about: attached, ...(photos.length > 0 && { photos }) }) : sendForRequest({ requestId: request ?? '', body })),
    uploadUrl: org ? () => uploadUrl({ organizerId: org }) : undefined,
    onSent: () => setAttached(undefined),
  });
  const data = pages.first;
  const unread = data?.thread?.unread ?? 0;

  useEffect(() => {
    if (org && unread > 0) read({ organizerId: org }).catch(() => {});
  }, [org, unread, read]);

  const choices = openChoices(pages.messages);

  return (
    <>
      <Stack.Screen options={{ title: t('manage.threads.title'), headerTitle: () => <ChatTitle faces={!(org && process.env.EXPO_OS === 'ios')} /> }} />
      <ChatFrame
        // A venue's messages are one of its tabs; a requester's page is pushed on its own.
        tabBar={!!org}
        bar={
          <DraftBar
            draft={draft}
            placeholder={t('manage.threads.venuePlaceholder')}
            top={attached ? <Attached about={attached} onDetach={() => setAttached(undefined)} /> : undefined}
            above={
choices.length > 0 && !draft.busy ? <Choices choices={choices} onPick={(c) => void draft.submit(c)} /> : undefined
            }
          />
        }>
        {!data ? (
          // Shaped like the chat: ours on the left, the venue's own on the right.
          <View style={{ gap: space.md }}>
            <Skeleton width="64%" height={space.xxxl * 2} />
            <View style={{ alignItems: 'flex-end' }}>
              <Skeleton width="48%" height={space.xxxl} />
            </View>
          </View>
        ) : (
          <View style={{ gap: space.lg }}>
            {pages.more ? null : <Hello />}
            <ThreadView
              messages={pages.messages}
              viewer="venue"
              name={t('manage.shell.notice.fallback.venue')}
              org={org}
              now={now}
              more={pages.more}
              loadingMore={pages.loadingMore}
              onMore={pages.loadMore}
              seen={data.thread?.seen}
              empty={null}
            />
          </View>
        )}
      </ChatFrame>
    </>
  );
}
