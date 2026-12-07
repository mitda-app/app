import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { DateTimeField, Field, ListRow, Section, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { slide } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Sheet, SheetHost } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { colors, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { enArg, englishShown, NO_EDITS, type EnEdits } from '@/utils/drop-english';
import { formatLong, formatShort, formatStamp } from '@/utils/format';

import { Actions, NotFound, SegmentedRow } from '../page';
import { AdminScreen, dots, ItemRow, ListOrDetail, ListSkeleton, MoreRow, SearchField, StaggerRow, Submit, ThumbIcon, useSelection, useShown, type PaneProps } from './panes';

type Drop = NonNullable<FunctionReturnType<typeof api.drop.adminGet>>;
type DropPick = { kind: 'event' | 'place'; id: string; blurb: string; title: string | null; startsAt: number | null; placeName: string | null; missing: boolean };
type Candidate = FunctionReturnType<typeof api.drop.candidates>[number];
type Status = Drop['status'];

const MAX_PICKS = 7; // convex/lib/drop.ts
const WEEK = 7 * DAY;
const SHOWN_CANDIDATES = 12;

const statusBadge = (status: Status): BadgeSpec => ({ label: t(`manage.admin.dropStatus.${status}`), tone: status === 'scheduled' ? 'default' : 'muted' });
const when = (pick: { startsAt: number | null; placeName: string | null }) =>
  [pick.startsAt != null && formatShort(pick.startsAt), pick.placeName].filter(Boolean).join(' · ') || undefined;

/** A drop's state in a sentence: a draft and the day it is meant for, when it goes out, or when it went out. */
const stateLine = (status: Status, publishAt: number) => t(`manage.more.drop.state.${status}`, { date: formatStamp(publishAt) });
const STATE_ICON = { draft: 'edit', scheduled: 'time', published: 'check' } as const;

const keyOf = (p: { kind: string; id: string }) => `${p.kind}:${p.id}`;

/**
 * One pick on its own surface: the sentence guests read over it, its place in the order, and the way to take it out.
 * What is typed goes straight into the drop's draft, so swiping the sheet away loses nothing; the drop's own buttons save.
 */
function PickSheet({ pick, index, count, en, onBlurb, onEn, onMove, onRemove, onClose }: { pick: DropPick; index: number; count: number; en: string; onBlurb: (text: string) => void; onEn: (text: string) => void; onMove: (to: number) => void; onRemove: () => void; onClose: () => void }) {
  return (
    <SheetHost onClose={onClose}>
      <Sheet
        title={pick.title ?? t('manage.admin.pickGone')}
        body={pick.missing ? t('manage.admin.pickMissing') : when(pick)}
        onClose={onClose}
        actions={
          <>
            <Button label={t('common.done')} onPress={onClose} />
            <Button variant="plain" tone="destructive" icon="trash" label={t('common.remove')} onPress={onRemove} />
          </>
        }>
        <Section>
          <Field label={t('manage.more.drop.blurbOf', { n: index + 1 })} value={pick.blurb} onChangeText={onBlurb} multiline maxLength={200} />
          <Field label={t('manage.more.drop.blurbEn')} hint={t('manage.more.drop.enHint')} value={en} onChangeText={onEn} multiline maxLength={300} />
        </Section>
        {count > 1 ? (
          <Section title={t('manage.more.drop.position')}>
            <SegmentedRow options={Array.from({ length: count }, (_, i) => ({ value: String(i), label: String(i + 1) }))} value={String(index)} onChange={(to) => onMove(Number(to))} />
          </Section>
        ) : null}
      </Sheet>
    </SheetHost>
  );
}

/**
 * What can still go into the drop: events of the week it is for and every published place, with its own search. Its
 * own component, so typing in the search (or in the drop's title) re-renders these rows only when they change.
 */
function Candidates({ citySlug, from, picks, onAdd }: { citySlug: string; from: number; picks: DropPick[]; onAdd: (c: Candidate) => void }) {
  const [search, setSearch] = useState('');
  // Another search or week keeps the rows until the new ones are in.
  const candidates = useKept(useQuery(api.drop.candidates, { citySlug, from, to: from + WEEK, search }));
  const full = picks.length >= MAX_PICKS;
  const taken = new Set(picks.map(keyOf));
  const open = candidates?.filter((c) => !taken.has(keyOf(c))) ?? [];
  return (
    <Section title={t('manage.admin.addPicks')} footer={full ? t('manage.admin.picksFull', { max: MAX_PICKS }) : open.length > SHOWN_CANDIDATES ? t('manage.admin.candidatesMore') : undefined}>
      <View style={{ padding: space.lg }}>
        <SearchField label={t('manage.admin.search.candidates')} onSearch={setSearch} />
      </View>
      {!candidates ? (
        <View style={{ padding: space.lg }}>
          <ListSkeleton rows={3} />
        </View>
      ) : open.length === 0 ? (
        <Message icon="search" title={t('manage.admin.candidatesEmpty')} />
      ) : null}
      {open.slice(0, SHOWN_CANDIDATES).map((c) => (
        <ItemRow
          key={keyOf(c)}
          thumb={<ThumbIcon icon={c.kind === 'event' ? 'calendar' : 'place'} />}
          title={c.title}
          subtitle={when(c)}
          badges={[{ label: t(`kind.${c.kind}`), tone: 'muted' }, c.hasDeal && { label: t('deal.heading'), tone: 'default' }]}
          trailing={full ? undefined : <Button variant="tonal" icon="add" label={t('manage.admin.addPick')} onPress={() => onAdd(c)} />}
        />
      ))}
    </Section>
  );
}

function Editor({ drop, slot, swap, done }: { drop?: Drop; slot: number } & Pick<PaneProps, 'swap' | 'done'>) {
  const { busy, error, run } = useRun();
  const save = useMutation(api.drop.save);
  const setStatus = useMutation(api.drop.setStatus);
  const publishNow = useMutation(api.drop.publishNow);
  const remove = useMutation(api.drop.remove);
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

  const persist = () =>
    save({
      dropId: drop?._id,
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
      setEnEdits(NO_EDITS); // saved: the server's English has them now
      const result = await after?.(dropId);
      if (!drop) swap(dropId);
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Icon name={STATE_ICON[status]} size="inline" color={colors.secondaryLabel} />
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ flex: 1 }}>
          {drop ? stateLine(status, drop.publishAt) : t('manage.more.drop.state.new')}
        </ThemedText>
      </View>
      <Section title={t('manage.admin.dropPreview')} footer={published ? t('manage.admin.dropPublishedHint') : undefined}>
        <Field label={t('manage.admin.dropTitle')} hint={t('manage.admin.dropTitleHint')} value={title} onChangeText={setTitle} maxLength={80} />
        <Field label={t('manage.admin.dropIntro')} value={intro} onChangeText={setIntro} multiline maxLength={400} />
        {published ? null : <DateTimeField label={t('manage.admin.dropPublishAt')} value={publishAt} onChange={setPublishAt} mode="datetime" />}
      </Section>
      <Section title={t('manage.more.drop.en')} footer={t('manage.more.drop.enHint')}>
        <Field label={t('manage.admin.dropTitle')} value={en.title} onChangeText={(title) => editEn({ title })} maxLength={120} />
        <Field label={t('manage.admin.dropIntro')} value={en.intro} onChangeText={(intro) => editEn({ intro })} multiline maxLength={600} />
      </Section>

      {/* The drop in the order guests get it, to read: each pick's sentence is written on the pick's own sheet. */}
      <Section title={t('manage.admin.picks', { count: picks.length, max: MAX_PICKS })}>
        {picks.length === 0 ? <Message icon="drop" title={t('manage.admin.picksEmpty')} /> : null}
        {picks.map((p, i) => (
          <ListRow
            key={keyOf(p)}
            leading={<ThumbIcon icon={p.missing ? 'warning' : p.kind === 'event' ? 'calendar' : 'place'} />}
            meta={dots(String(i + 1), when(p))}
            title={p.title ?? t('manage.admin.pickGone')}
            subtitle={p.missing ? t('manage.admin.pickMissing') : p.blurb.trim() || t('manage.more.drop.noBlurb')}
            accessory="edit"
            onPress={() => setOpenKey(keyOf(p))}
          />
        ))}
      </Section>
      {openAt < 0 ? null : (
        <PickSheet
          pick={picks[openAt]}
          index={openAt}
          count={picks.length}
          en={en.blurbs[keyOf(picks[openAt])] ?? ''}
          onBlurb={(blurb) => patch(openAt, blurb)}
          onEn={(text) => editEn({ blurbs: { ...enEdits.blurbs, [keyOf(picks[openAt])]: text } })}
          onMove={(to) => move(openAt, to)}
          onRemove={() => setPicks(picks.filter((_, j) => j !== openAt))}
          onClose={() => setOpenKey(undefined)}
        />
      )}

      {/* The week's events follow the day the drop goes out. */}
      <Candidates citySlug={citySlug} from={publishAt} picks={picks} onAdd={(c) => setPicks([...picks, { kind: c.kind, id: c.id, title: c.title, startsAt: c.startsAt, placeName: c.placeName, blurb: '', missing: false }])} />

      <Submit label={t(published ? 'common.save' : 'manage.admin.saveDraft')} busy={busy} error={error} onPress={() => act(undefined, () => t('manage.admin.saved'))} />
      {published ? null : (
        // Glides down when the save's error line appears above it.
        <Animated.View layout={slide}>
          <Actions>
            {status === 'scheduled' ? (
              <Button
                variant="tonal"
                label={t('manage.admin.unschedule')}
                disabled={busy}
                style={{ flexGrow: 1 }}
                onPress={() => act((dropId) => setStatus({ dropId, status: 'draft' }), () => t('manage.admin.unscheduled'))}
              />
            ) : (
              <Button
                variant="tonal"
                icon="time"
                label={t('manage.admin.schedule')}
                disabled={busy}
                style={{ flexGrow: 1 }}
                onPress={() => act((dropId) => setStatus({ dropId, status: 'scheduled' }), () => t('manage.admin.scheduled', { date: formatLong(publishAt) }))}
              />
            )}
            <Button
              variant="tonal"
              icon="bell"
              label={t('manage.admin.publishNow')}
              disabled={busy}
              style={{ flexGrow: 1 }}
              onPress={() =>
                confirm({
                  title: t('manage.admin.publishNowConfirm'),
                  body: t('manage.admin.publishNowBody'),
                  action: t('manage.admin.publishNow'),
                  destructive: false,
                  onConfirm: () => act((dropId) => publishNow({ dropId }), (result) => t('manage.admin.publishedTo', { count: (result as { sentTo: number }).sentTo })),
                })
              }
            />
            {drop ? (
              <Button
                variant="plain"
                tone="destructive"
                icon="trash"
                label={t('manage.admin.deleteDrop')}
                disabled={busy}
                style={{ flexGrow: 1 }}
                onPress={() =>
                  confirm({
                    title: t('manage.admin.deleteDropConfirm', { name: drop.title }),
                    action: t('manage.admin.deleteDrop'),
                    onConfirm: async () => {
                      if (await run(() => remove({ dropId: drop._id }), t('manage.admin.dropDeleted'))) done(true);
                    },
                  })
                }
              />
            ) : null}
          </Actions>
        </Animated.View>
      )}
    </>
  );
}

/** How full a drop is: "5 / 7" over "Picks", so the column lines up down the list. */
function PickCount({ count }: { count: number }) {
  return (
    <View accessible accessibilityLabel={t('manage.more.drop.picksOf', { count, max: MAX_PICKS })} style={{ alignItems: 'flex-end' }}>
      <ThemedText variant="label" style={{ fontVariant: ['tabular-nums'] }}>
        {`${count} / ${MAX_PICKS}`}
      </ThemedText>
      <ThemedText variant="caption" tone="secondaryLabel">
        {t('manage.more.drop.picks')}
      </ThemedText>
    </View>
  );
}

function DropPane({ id, swap, done }: PaneProps) {
  const [now] = useState(() => Date.now());
  const isNew = id === 'new';
  const { slug } = useCity();
  const drop = useQuery(api.drop.adminGet, isNew ? 'skip' : { dropId: id as Id<'drops'> });
  const slot = useQuery(api.drop.nextSlot, isNew ? { now, citySlug: slug } : 'skip');
  if (isNew ? slot === undefined : drop === undefined) return <ListSkeleton rows={4} thumb={false} />;
  if (!isNew && !drop) return <NotFound back={t('manage.frame.more.drop')} onBack={() => done(true)} />;
  // Mounted once loaded, so the fields start from the stored values; the status in the key resets it after publish.
  return <Editor key={drop ? `${drop._id}:${drop.status}` : 'new'} drop={drop ?? undefined} slot={slot ?? now} swap={swap} done={done} />;
}

function List({ initial }: { initial?: string }) {
  const { wide, selected, open, swap, done } = useSelection(initial, (id) => `/manage/admin/drop/${id}`);
  const { slug } = useCity();
  const drops = useQuery(api.drop.adminList, { citySlug: slug });
  // One a week: the list grows for as long as the app runs.
  const { shown, rest, more } = useShown(drops ?? []);
  return (
    <AdminScreen
      title={t('manage.admin.nav.drop')}
      section="drop"
      add={{ label: t('manage.admin.newDrop'), onPress: () => open('new') }}
      detail={selected ? <DropPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!drops ? (
        <ListSkeleton rows={4} />
      ) : drops.length === 0 ? (
        <Message icon="drop" title={t('manage.admin.noDrops')} body={t('manage.admin.noDropsBody')} action={{ label: t('manage.admin.newDrop'), onPress: () => open('new') }} />
      ) : (
        <Section>
          {shown.map((d, i) => (
            <StaggerRow key={d._id} index={i}>
              <ItemRow
                thumb={<ThumbIcon icon={STATE_ICON[d.status]} />}
                title={d.title}
                subtitle={stateLine(d.status, d.publishAt)}
                badges={[statusBadge(d.status)]}
                trailing={<PickCount count={d.itemCount} />}
                selected={wide && d._id === selected}
                onPress={() => open(d._id)}
              />
            </StaggerRow>
          ))}
          {/* Only while rows wait: an empty child would still get the section's hairline. */}
          {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
        </Section>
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
      title={t(selected === 'new' ? 'manage.admin.newDrop' : 'manage.admin.editDrop')}
      pane={DropPane}
      list={<List initial={selected} />}
    />
  );
}
