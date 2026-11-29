import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { BODY_MAX, fill as fillReply } from '@convex/lib/reply';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ChoiceChips, Field, ListRow, Section, useLeaveGuard } from '@/components/form';
import { Appear } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { DangerButton, NotFound, PageSkeleton } from '../page';
import { useRowAction } from './actions';
import { AdminScreen, ListOrDetail, ListSkeleton, StaggerRow, Submit, useSelection, type PaneProps } from './panes';

type Kind = 'return' | 'message';
type Reply = FunctionReturnType<typeof api.replies.list>[number];

const KINDS: readonly Kind[] = ['return', 'message'];
const kindLabel = (k: Kind) => t(k === 'return' ? 'manage.threads.replies.kindReturn' : 'manage.threads.replies.kindMessage');
const path = (id: string) => `/manage/admin/replies?id=${id}`;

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
function Editor({ reply, swap, done }: { reply?: Reply; swap: PaneProps['swap']; done: PaneProps['done'] }) {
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
    let id = reply?._id as string | undefined;
    const ok = await run(async () => {
      id = await save({ id: reply?._id, title, body, kind });
    }, t('manage.threads.replies.saved'));
    if (!ok || !id) return;
    allow();
    if (reply) done();
    else swap(id);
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
          done(true);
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
      {reply ? <DangerButton label={t('manage.threads.replies.remove')} onPress={ask} /> : null}
    </>
  );
}

function ReplyPane({ id, swap, done }: PaneProps) {
  const all = useQuery(api.replies.list, {});
  if (!all) return <PageSkeleton />;
  const reply = all.find((r) => r._id === id);
  if (id !== 'new' && !reply) return <NotFound back={t('manage.threads.back')} onBack={() => done(true)} />;
  return <Editor key={id} reply={reply} swap={swap} done={done} />;
}

function List({ initial }: { initial?: string }) {
  const { wide, selected, open, swap, done } = useSelection(initial, path);
  const all = useQuery(api.replies.list, {});
  const title = t('manage.threads.replies.title');
  return (
    <AdminScreen
      title={title}
      section="inbox"
      accessory={<Button variant="tonal" icon="add" label={t('manage.threads.replies.new')} onPress={() => open('new')} />}
      detail={selected ? <ReplyPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!all ? (
        <ListSkeleton rows={4} thumb={false} />
      ) : all.length === 0 ? (
        <Message icon="edit" title={t('manage.threads.replies.emptyTitle')} body={t('manage.threads.replies.empty')} action={{ label: t('manage.threads.replies.new'), onPress: () => open('new') }} />
      ) : (
        KINDS.filter((k) => all.some((r) => r.kind === k)).map((k) => (
          <Appear key={k}>
            <Section title={kindLabel(k)}>
              {all
                .filter((r) => r.kind === k)
                .map((r, i) => (
                  <StaggerRow key={r._id} index={i}>
                    <ListRow title={r.title} subtitle={r.body.split('\n')[0]} selected={wide && r._id === selected} onPress={() => open(r._id)} />
                  </StaggerRow>
                ))}
            </Section>
          </Appear>
        ))
      )}
    </AdminScreen>
  );
}

/** /manage/admin/replies (+ `?id=<id|new>`): the saved replies by kind, and their editor. Under Inbox → "Antworten". */
export function AdminReplies({ selected }: { selected?: string }) {
  return (
    <ListOrDetail
      selected={selected}
      path={path}
      section="inbox"
      title={t(selected === 'new' ? 'manage.threads.replies.new' : 'manage.threads.replies.edit')}
      pane={ReplyPane}
      list={<List initial={selected} />}
    />
  );
}
