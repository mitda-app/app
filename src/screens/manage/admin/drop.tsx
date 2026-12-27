import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRef, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { DateTimeField, Field, Section, useLeaveGuard, type BadgeSpec } from '@/components/form';
import { Message } from '@/components/screen-state';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { enArg, englishShown, NO_EDITS, type EnEdits } from '@/utils/drop-english';
import { formatDayDate, formatLong, formatStamp } from '@/utils/format';

import { useBinned } from '../bin';
import { Columns, DangerButton, NotFound, SegmentedRow } from '../page';
import { ItemList } from './list';
import { AdminScreen, ListOrDetail, ListSkeleton, PaneHead, Submit, ThumbIcon, useSelection, type PaneProps } from './panes';
import { Candidates, keyOf, pickOf, PickRow, PickSheet, type Picked } from './picks';

type Drop = NonNullable<FunctionReturnType<typeof api.drop.adminGet>>;
type DropPick = Picked & { blurb: string };
type Status = Drop['status'];

const MAX_PICKS = 7; // convex/lib/drop.ts
const WEEK = 7 * DAY;

const statusBadge = (status: Status): BadgeSpec => ({ label: t(`manage.admin.dropStatus.${status}`), tone: status === 'scheduled' ? 'default' : 'muted' });

/** A drop's state in a sentence: a draft and the day it is meant for, when it goes out, or when it went out. */
const stateLine = (status: Status, publishAt: number) => t(`manage.more.drop.state.${status}`, { date: formatStamp(publishAt) });
const STATE_ICON = { draft: 'edit', scheduled: 'time', published: 'check' } as const;

function Editor({ drop, slot, swap, done }: { drop?: Drop; slot: number } & Pick<PaneProps, 'swap' | 'done'>) {
  const { busy, error, run } = useRun();
  const save = useMutation(api.drop.save);
  const setStatus = useMutation(api.drop.setStatus);
  const publishNow = useMutation(api.drop.publishNow);
  const remove = useMutation(api.drop.remove);
  const binned = useBinned();
  const [title, setGermanTitle] = useState(drop?.title ?? '');
  const [intro, setGermanIntro] = useState(drop?.intro ?? '');
  const [publishAt, setPublishAt] = useState(drop?.publishAt ?? slot);
  const [picks, setPicks] = useState<DropPick[]>(drop?.items ?? []);
  // The English: what the server has (the model's, read live, so a translation that arrives while this is open shows),
  // under the fields the admin changed here. Only those are sent; the server lays them over the rest (convex/drop.ts `save`).
  const [enEdits, setEnEdits] = useState<EnEdits>(NO_EDITS);
  const en = englishShown(drop, enEdits);
  const editEn = (next: Partial<EnEdits>) => setEnEdits({ ...enEdits, ...next });
  // A changed German sentence makes its English stale: the edits go, and the save translates again.
  const setTitle = (text: string) => (setGermanTitle(text), setEnEdits(NO_EDITS));
  const setIntro = (text: string) => (setGermanIntro(text), setEnEdits(NO_EDITS));
  // The pick whose sheet is open.
  const [openKey, setOpenKey] = useState<string>();
  // A new drop is for the admin's current region (Account); a saved one keeps its own.
  const { slug } = useCity();
  const citySlug = drop?.citySlug ?? slug;
  const status: Status = drop?.status ?? 'draft';
  const published = status === 'published';
  const openAt = picks.findIndex((p) => keyOf(p) === openKey);
  // Against the stored drop (read live, so a save clears it); a published one keeps its own date (convex/drop.ts `save`).
  const items = (list: DropPick[]) => JSON.stringify(list.map(({ kind, id, blurb }) => [kind, id, blurb]));
  const dirty =
    title !== (drop?.title ?? '') ||
    intro.trim() !== (drop?.intro ?? '') ||
    (!published && publishAt !== (drop?.publishAt ?? slot)) ||
    items(picks) !== items(drop?.items ?? []) ||
    enEdits !== NO_EDITS;
  const allow = useLeaveGuard(dirty);
  // A new drop's id once its first save went through: a retry after a refused follow-up step saves it again, not a second one.
  const created = useRef<Id<'drops'>>(undefined);

  const persist = () =>
    save({
      dropId: drop?._id ?? created.current,
      citySlug,
      title,
      intro: intro.trim() || undefined,
      publishAt,
      items: picks.map(({ kind, id, blurb }) => ({ kind, id, blurb })),
      ...enArg(enEdits, picks),
    });
  /** Every action saves first, so what is scheduled or sent is what is on screen. */
  const act = (after: ((dropId: Id<'drops'>) => Promise<unknown>) | undefined, doneText: (result: unknown) => string) =>
    run(async () => {
      const dropId = await persist();
      created.current = dropId;
      setEnEdits(NO_EDITS); // saved: the server's English has them now
      const result = await after?.(dropId);
      if (!drop) {
        allow();
        swap(dropId);
      }
      return result;
    }, doneText);
  const move = (i: number, to: number) => {
    const next = [...picks];
    next.splice(to, 0, ...next.splice(i, 1));
    setPicks(next);
  };
  const patch = (i: number, blurb: string) => {
    setPicks(picks.map((p, j) => (j === i ? { ...p, blurb } : p)));
    setEnEdits(NO_EDITS);
  };

  return (
    <>
      <PaneHead
        leading={<ThumbIcon icon="drop" />}
        title={drop?.title || t('manage.admin.newDrop')}
        line={drop ? undefined : t('manage.more.drop.state.new')}
        badge={drop ? statusBadge(status) : null}
        note={drop ? { text: stateLine(status, drop.publishAt), light: published ? 'ok' : undefined } : null}
      />
      {/* The desk has the room: the two languages side by side. */}
      <Columns
        left={
      <Section title={t('manage.admin.dropPreview')} footer={published ? t('manage.admin.dropPublishedHint') : undefined}>
        <Field label={t('manage.admin.dropTitle')} hint={t('manage.admin.dropTitleHint')} value={title} onChangeText={setTitle} maxLength={80} />
        <Field label={t('manage.admin.dropIntro')} value={intro} onChangeText={setIntro} multiline maxLength={400} />
        {published ? null : <DateTimeField label={t('manage.admin.dropPublishAt')} value={publishAt} onChange={setPublishAt} mode="datetime" />}
      </Section>
        }
        right={
      <Section title={t('manage.more.drop.en')} footer={t('manage.more.drop.enHint')}>
        <Field label={t('manage.admin.dropTitle')} value={en.title} onChangeText={(title) => editEn({ title })} maxLength={120} />
        <Field label={t('manage.admin.dropIntro')} value={en.intro} onChangeText={(intro) => editEn({ intro })} multiline maxLength={600} />
      </Section>
        }
      />

      {/* The drop in the order guests get it, to read: each pick's sentence is written on the pick's own sheet. */}
      <Section title={t('manage.admin.picks', { count: picks.length, max: MAX_PICKS })}>
        {picks.length === 0 ? <Message icon="drop" title={t('manage.admin.picksEmpty')} /> : null}
        {picks.map((p, i) => (
          <PickRow key={keyOf(p)} pick={p} index={i} line={p.blurb.trim() || t('manage.more.drop.noBlurb')} onPress={() => setOpenKey(keyOf(p))} />
        ))}
      </Section>
      {openAt < 0 ? null : (
        <PickSheet pick={picks[openAt]} onRemove={() => setPicks(picks.filter((_, j) => j !== openAt))} onClose={() => setOpenKey(undefined)}>
          <Section>
            <Field label={t('manage.more.drop.blurbOf', { n: openAt + 1 })} value={picks[openAt].blurb} onChangeText={(blurb) => patch(openAt, blurb)} multiline maxLength={200} />
            <Field
              label={t('manage.more.drop.blurbEn')}
              hint={t('manage.more.drop.enHint')}
              value={en.blurbs[keyOf(picks[openAt])] ?? ''}
              onChangeText={(text) => editEn({ blurbs: { ...enEdits.blurbs, [keyOf(picks[openAt])]: text } })}
              multiline
              maxLength={300}
            />
          </Section>
          {picks.length > 1 ? (
            <Section title={t('manage.more.drop.position')}>
              <SegmentedRow options={picks.map((_, i) => ({ value: String(i), label: String(i + 1) }))} value={String(openAt)} onChange={(to) => move(openAt, Number(to))} />
            </Section>
          ) : null}
        </PickSheet>
      )}

      {/* The week's events follow the day the drop goes out. */}
      <Candidates
        citySlug={citySlug}
        from={publishAt}
        to={publishAt + WEEK}
        picks={picks}
        max={MAX_PICKS}
        title={t('manage.admin.addPicks')}
        full={t('manage.admin.picksFull', { max: MAX_PICKS })}
        empty={t('manage.admin.candidatesEmpty')}
        onAdd={(c) => setPicks([...picks, { ...pickOf(c), blurb: '' }])}
      />

      {drop ? (
        <DangerButton
          label={t('manage.admin.deleteDrop')}
          onPress={() =>
            confirm({
              title: t('manage.admin.deleteDropConfirm', { name: drop.title }),
              body: t('bin.body'),
              action: t('manage.admin.deleteDrop'),
              onConfirm: async () => {
                if (await run(() => remove({ dropId: drop._id }), (r) => void binned(r))) {
                  allow();
                  done(true);
                }
              },
            })
          }
        />
      ) : null}

      {/* The blue button is always the step that puts it in front of people; what is out already, it saves. */}
      {published ? (
        <Submit label={t('common.save')} busy={busy} error={error} onPress={() => act(undefined, () => t('manage.admin.saved'))} />
      ) : (
        <Submit
          icon="bell"
          label={t('manage.admin.publishNow')}
          busy={busy}
          error={error}
          onPress={() =>
            confirm({
              title: t('manage.admin.publishNowConfirm'),
              body: t('manage.admin.publishNowBody'),
              action: t('manage.admin.publishNow'),
              destructive: false,
              onConfirm: () => act((dropId) => publishNow({ dropId }), (result) => t('manage.admin.publishedTo', { count: (result as { sentTo: number }).sentTo })),
            })
          }>
          <Button variant="plain" label={t('manage.admin.saveDraft')} disabled={busy} onPress={() => act(undefined, () => t('manage.admin.saved'))} />
          {status === 'scheduled' ? (
            <Button variant="tonal" label={t('manage.admin.unschedule')} disabled={busy} onPress={() => act((dropId) => setStatus({ dropId, status: 'draft' }), () => t('manage.admin.unscheduled'))} />
          ) : (
            <Button variant="tonal" icon="time" label={t('manage.admin.schedule')} disabled={busy} onPress={() => act((dropId) => setStatus({ dropId, status: 'scheduled' }), () => t('manage.admin.scheduled', { date: formatLong(publishAt) }))} />
          )}
        </Submit>
      )}
    </>
  );
}

export function DropPane({ id, swap, done }: PaneProps) {
  const [now] = useState(() => Date.now());
  const isNew = id === 'new';
  const { slug } = useCity();
  const drop = useQuery(api.drop.adminGet, isNew ? 'skip' : { dropId: id as Id<'drops'> });
  const slot = useQuery(api.drop.nextSlot, isNew ? { now, citySlug: slug } : 'skip');
  if (isNew ? slot === undefined : drop === undefined) return <ListSkeleton rows={4} thumb={false} />;
  if (!isNew && !drop) return <NotFound back={t('manage.frame.more.drop')} onBack={() => done(true)} />;
  // Mounted once loaded, so the fields start from the stored values; a status change (a scheduled publish) keeps what is typed.
  return <Editor key={drop?._id ?? 'new'} drop={drop ?? undefined} slot={slot ?? now} swap={swap} done={done} />;
}

function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, (id) => `/manage/admin/drop/${id}`);
  const { slug } = useCity();
  const drops = useQuery(api.drop.adminList, { citySlug: slug });
  return (
    <AdminScreen
      title={t('manage.frame.more.drop')}
      section="drop"
      add={{ label: t('manage.admin.newDrop'), onPress: () => open('new') }}
      thing={selected ? { kind: 'drop', id: selected } : undefined}
      detail={selected ? <DropPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!drops ? (
        <ListSkeleton rows={4} />
      ) : (
        <ItemList
          filters={(['draft', 'scheduled', 'published'] as const).map((s) => ({ tag: s, label: statusBadge(s).label }))}
          selected={selected}
          empty={<Message icon="calm-blob" title={t('manage.admin.noDrops')} body={t('manage.admin.noDropsBody')} action={{ label: t('manage.admin.newDrop'), onPress: () => open('new') }} />}
          items={drops.map((d) => ({
            key: d._id,
            lead: (small) => <ThumbIcon icon={STATE_ICON[d.status]} light={d.status === 'published' ? undefined : d.status === 'scheduled' ? 'ok' : 'wait'} small={small} />,
            title: d.title,
            line: t('manage.more.drop.picksOf', { count: d.itemCount, max: MAX_PICKS }),
            with: d.first,
            more: d.itemCount - d.first.length,
            when: formatDayDate(d.publishAt),
            at: d.publishAt,
            badge: statusBadge(d.status),
            tags: [d.status],
            onPress: () => open(d._id),
          }))}
        />
      )}
    </AdminScreen>
  );
}

/** /manage/admin/drop (+ /manage/admin/drop/<id|new>): the Wochenend-Drops and their editor. */
export function AdminDrop({ selected }: { selected?: string }) {
  return (
    <ListOrDetail
      selected={selected}
      path={(id) => `/manage/admin/drop/${id}`}
      section="drop"
      kind="drop"
      title={t(selected === 'new' ? 'manage.admin.newDrop' : 'manage.admin.editDrop')}
      pane={DropPane}
      list={<List initial={selected} />}
    />
  );
}
