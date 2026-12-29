import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack, useIsFocused } from 'expo-router';
import { use, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { AvatarStack } from '@/components/avatar-stack';
import { Chip } from '@/components/chip';
import { BarInset } from '@/components/message-bar';
import { Appear } from '@/components/motion';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, radius, space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';

import { parseAbout, TEAM } from './thread/model';
import { Attached, ChatFrame, DraftBar, openChoices, ThreadView, useDraft, useThreadPages } from './thread/view';

type VenuePage = FunctionReturnType<typeof api.threads.mine>;

/** Where the conversation starts: who reads it. */
function Hello() {
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingHorizontal: space.xl, paddingBottom: space.sm }}>
      <AvatarStack names={TEAM} size="lg" />
      <ThemedText variant="displaySmall" style={{ textAlign: 'center' }}>
        {t('manage.threads.helloTitle')}
      </ThemedText>
      {/* How soon we answer: here, not in the bar, where it ran under the bar's buttons (owner, 2026-12-15). */}
      <ThemedText variant="label" style={{ textAlign: 'center' }}>
        {t('manage.threads.soon')}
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
  const now = useNow();
  // The tab stays mounted: a later "Frage dazu stellen" comes as new params, and its item replaces the one attached.
  const asked = `${about}|${title}`;
  const [attachedFor, setAttachedFor] = useState({ asked, about: org ? parseAbout(about, title) : undefined });
  if (attachedFor.asked !== asked) setAttachedFor({ asked, about: org ? parseAbout(about, title) : undefined });
  const attached = attachedFor.about;
  const detach = () => setAttachedFor((a) => ({ ...a, about: undefined }));
  const draft = useDraft({
    send: (body, photos) => (org ? send({ organizerId: org, body, about: attached, ...(photos.length > 0 && { photos }) }) : sendForRequest({ requestId: request ?? '', body })),
    uploadUrl: org ? () => uploadUrl({ organizerId: org }) : undefined,
    onSent: detach,
  });
  const data = pages.first;
  const unread = data?.thread?.unread ?? 0;

  // Read only while it is on screen: a message that comes in while another tab is open stays unread.
  const focused = useIsFocused();
  useEffect(() => {
    if (focused && org && unread > 0) read({ organizerId: org }).catch(() => {});
  }, [focused, org, unread, read]);

  const choices = openChoices(pages.messages);

  return (
    <>
      {/* The bar's own title, like a guest's event or place page. */}
      <Stack.Screen options={{ title: t('manage.threads.title') }} />
      {/* At the desk a conversation is a column, not two edges of a wide window. */}
      <View style={{ flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
        <ChatFrame
          // A venue's messages sit over its tab bar; a requester's page is pushed on its own. On the web the stack ends above the bar already (venue/shell.tsx).
          tabBar={!!org && process.env.EXPO_OS !== 'web'}
          bar={
            <DraftBar
              draft={draft}
              placeholder={t('manage.threads.venuePlaceholder')}
              top={attached ? <Attached about={attached} onDetach={detach} /> : undefined}
              above={choices.length > 0 && !draft.busy ? <Choices choices={choices} onPick={(c) => void draft.submit(c)} /> : undefined}
            />
          }>
          {!data ? (
            // Shaped like the chat: ours on the left, the venue's own on the right.
            <View style={{ gap: space.md }}>
              <Skeleton width="64%" height={space.xxxl * 2} corner={radius.xl} />
              <View style={{ alignItems: 'flex-end' }}>
                <Skeleton width="48%" height={space.xxxl} corner={radius.xl} row={1} />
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
      </View>
    </>
  );
}
