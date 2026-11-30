import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { BODY_MAX, fill as fillReply } from '@convex/lib/reply';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Card } from '@/components/card';
import { ChoiceChips, Field, Section, useLeaveGuard } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { Actions } from '../page';
import { useRowAction } from './actions';
import { AdminScreen, ListSkeleton, StaggerRow, Submit } from './panes';

type Kind = 'return' | 'message';
type Reply = FunctionReturnType<typeof api.replies.list>[number];

const KINDS: readonly Kind[] = ['return', 'message'];
const kindLabel = (k: Kind) => t(k === 'return' ? 'manage.threads.replies.kindReturn' : 'manage.threads.replies.kindMessage');

/**
 * The saved replies of one kind as a row of chips (docs/tech/ADMIN.md "Saved replies"): a tap hands the text, with
 * {venue} and {title} filled from `fill`, to `onPick`; the caller puts it into its own text field. While loading and
 * when there are none only the quiet way to the manage screen shows; it stays under the chips too.
 */
export function SavedReplies({ kind, fill, onPick }: { kind: 'return' | 'message'; fill?: { venue?: string; title?: string }; onPick: (text: string) => void }) {
  const replies = useQuery(api.replies.list, { kind });
  return (
    <View style={{ gap: space.xs }}>
      {replies && replies.length > 0 ? (
        <Appear>
          <View accessibilityLabel={t('manage.threads.replies.pick')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {replies.map((r) => (
              <Chip key={r._id} label={r.title} selected={false} onPress={() => onPick(fillReply(r.body, fill ?? {}))} />
            ))}
          </View>
        </Appear>
      ) : null}
      <Button variant="plain" tone="secondaryLabel" label={t('manage.threads.replies.manage')} href={'/manage/admin/replies' as Href} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

/** Create or change one saved reply: kind, title, the text with its placeholders and a live preview. */
function Editor({ reply, onClose }: { reply?: Reply; onClose: () => void }) {
  const save = useMutation(api.replies.save);
  const remove = useMutation(api.replies.remove);
  const act = useRowAction();
  const { busy, error, run } = useRun();
  const [kind, setKind] = useState<Kind>(reply?.kind ?? 'message');
  const [title, setTitle] = useState(reply?.title ?? '');
  const [body, setBody] = useState(reply?.body ?? '');
  const dirty = kind !== (reply?.kind ?? 'message') || title !== (reply?.title ?? '') || body !== (reply?.body ?? '');
  const allow = useLeaveGuard(dirty);
  const preview = fillReply(body.trim(), { venue: t('manage.threads.replies.previewVenue'), title: t('manage.threads.replies.previewTitle') });

  const submit = async () => {
    if (!(await run(() => save({ id: reply?._id, title, body, kind }), t('manage.threads.replies.saved')))) return;
    allow();
    onClose();
  };

  const ask = () =>
    reply &&
    confirm({
      title: t('manage.threads.replies.removeTitle', { title: reply.title }),
      body: t('manage.threads.replies.removeBody'),
      action: t('manage.threads.replies.remove'),
      onConfirm: () =>
        void act(() => remove({ id: reply._id }), t('manage.threads.replies.removed')).then((ok) => {
          if (!ok) return;
          allow();
          onClose();
        }),
    });

  return (
    <>
      <Section title={t(reply ? 'manage.threads.replies.edit' : 'manage.threads.replies.new')} footer={t(kind === 'return' ? 'manage.threads.replies.kindReturnHint' : 'manage.threads.replies.kindMessageHint')}>
        <ChoiceChips single options={KINDS.map((k) => ({ value: k, label: kindLabel(k) }))} value={[kind]} onChange={([k]) => k && setKind(k)} />
      </Section>
      <Section footer={t('manage.threads.replies.placeholders')}>
        <Field label={t('manage.threads.replies.nameLabel')} value={title} onChangeText={setTitle} placeholder={t('manage.threads.replies.namePlaceholder')} maxLength={80} />
        <Field multiline label={t('manage.threads.replies.bodyLabel')} value={body} onChangeText={setBody} placeholder={t('manage.threads.replies.bodyPlaceholder')} maxLength={BODY_MAX} />
      </Section>
      {preview ? (
        <Appear>
          <Section title={t('manage.threads.replies.preview')}>
            <View style={{ padding: space.lg }}>
              <ThemedText selectable>{preview}</ThemedText>
            </View>
          </Section>
        </Appear>
      ) : null}
      <Submit label={t('manage.threads.replies.save')} busy={busy} disabled={!title.trim() || !body.trim()} error={error} onPress={submit} />
      <Actions>
        <Button variant="plain" label={t('account.cancel')} onPress={onClose} />
        {reply ? <Button variant="plain" tone="destructive" icon="trash" label={t('manage.threads.replies.remove')} onPress={ask} /> : null}
      </Actions>
    </>
  );
}

/**
 * /manage/admin/replies (+ `?id=<id|new>`, which opens that one's editor): the saved replies as cards with their whole
 * text, so the right one is found by reading it. "Bearbeiten" turns a card into its editor where it is; one at a time.
 */
export function AdminReplies({ selected }: { selected?: string }) {
  const all = useQuery(api.replies.list, {});
  const [picked, setEditing] = useState(selected);
  // An id from the address that no longer exists edits nothing (and must not lock the other cards).
  const editing = picked === 'new' || all?.some((r) => r._id === picked) ? picked : undefined;
  const close = () => setEditing(undefined);
  return (
    <AdminScreen
      title={t('manage.threads.replies.title')}
      section="replies"
      accessory={<Button variant="tonal" icon="add" label={t('manage.threads.replies.new')} disabled={editing !== undefined} onPress={() => setEditing('new')} />}>
      {editing === 'new' ? (
        <Appear style={{ gap: space.lg }}>
          <Editor onClose={close} />
        </Appear>
      ) : null}
      {!all ? (
        <ListSkeleton rows={4} thumb={false} />
      ) : all.length === 0 ? (
        editing === 'new' ? null : (
          <Message icon="edit" title={t('manage.threads.replies.emptyTitle')} body={t('manage.threads.replies.empty')} action={{ label: t('manage.threads.replies.new'), onPress: () => setEditing('new') }} />
        )
      ) : (
        // By kind, so the replies for the same moment sit together; the badge names the kind on each card.
        KINDS.flatMap((k) => all.filter((r) => r.kind === k)).map((r, i) => (
          <StaggerRow key={r._id} index={i}>
            <Swap id={r._id === editing ? 'edit' : 'card'} style={{ gap: space.lg }}>
              {r._id === editing ? (
                <Editor reply={r} onClose={close} />
              ) : (
                <Card>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
                    <ThemedText variant="headline" accessibilityRole="header" aria-level={3} style={{ flex: 1 }}>
                      {r.title}
                    </ThemedText>
                    <Badge label={kindLabel(r.kind)} muted={r.kind === 'message'} />
                  </View>
                  <ThemedText selectable>{r.body}</ThemedText>
                  <Actions>
                    <Button variant="tonal" icon="edit" label={t('manage.more.replies.edit')} disabled={editing !== undefined} onPress={() => setEditing(r._id)} />
                  </Actions>
                </Card>
              )}
            </Swap>
          </StaggerRow>
        ))
      )}
    </AdminScreen>
  );
}
