import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { DateTimeField, Field, Section, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear, slide } from '@/components/motion';
import { EventPreview, PlacePreview } from '@/components/preview';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { colors, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate, formatLong, formatShort, formatTime } from '@/utils/format';

import { Actions, NotFound } from '../page';
import { AdminScreen, ItemRow, ListOrDetail, ListSkeleton, SearchField, StaggerRow, Submit, ThumbIcon, useSelection, type PaneProps } from './panes';

type Drop = NonNullable<FunctionReturnType<typeof api.drop.adminGet>>;
type DropPick = { kind: 'event' | 'place'; id: string; blurb: string; title: string | null; startsAt: number | null; placeName: string | null; missing: boolean };
type Status = Drop['status'];

const MAX_PICKS = 7; // convex/lib/drop.ts
const WEEK = 7 * DAY;
const SHOWN_CANDIDATES = 12;

const statusBadge = (status: Status): BadgeSpec => ({ label: t(`manage.admin.dropStatus.${status}`), tone: status === 'scheduled' ? 'default' : 'muted' });
const when = (pick: { startsAt: number | null; placeName: string | null }) =>
  [pick.startsAt != null && formatShort(pick.startsAt), pick.placeName].filter(Boolean).join(' · ') || undefined;

/** A drop's state in a sentence: a draft and the day it is meant for, when it goes out, or when it went out. */
const stateLine = (status: Status, publishAt: number) => t(`manage.more.drop.state.${status}`, { date: `${formatDate(publishAt)}, ${formatTime(publishAt)}` });
const STATE_ICON = { draft: 'edit', scheduled: 'time', published: 'check' } as const;

/** One pick the way guests get it: the feed's card, without picture and price (the editor's queries carry neither). */
function PickCard({ pick }: { pick: DropPick }) {
  // shortcut: the editor queries carry no picture, categories or price, so the cards show brand art and no price.
  return pick.kind === 'event' ? (
    <EventPreview title={pick.title ?? t('manage.admin.pickGone')} startsAt={pick.startsAt ?? 0} placeName={pick.placeName} image={null} noImage={false} categories={[]} isFree={false} />
  ) : (
    <PlacePreview name={pick.title ?? t('manage.admin.pickGone')} image={null} noImage={false} categories={[]} priceLevel={0} />
  );
}

function Editor({ drop, slot, swap, done }: { drop?: Drop; slot: number } & Pick<PaneProps, 'swap' | 'done'>) {
  const { busy, error, run } = useRun();
  const save = useMutation(api.drop.save);
  const setStatus = useMutation(api.drop.setStatus);
  const publishNow = useMutation(api.drop.publishNow);
  const remove = useMutation(api.drop.remove);
  const [title, setTitle] = useState(drop?.title ?? '');
  const [intro, setIntro] = useState(drop?.intro ?? '');
  const [publishAt, setPublishAt] = useState(drop?.publishAt ?? slot);
  const [picks, setPicks] = useState<DropPick[]>(drop?.items ?? []);
  const [search, setSearch] = useState('');
  // A new drop is for the admin's current region (Account); a saved one keeps its own.
  const { slug } = useCity();
  const citySlug = drop?.citySlug ?? slug;
  // Events of the week the drop is for, and every published place. Another search or week keeps the rows until the new ones are in.
  const candidates = useKept(useQuery(api.drop.candidates, { citySlug, from: publishAt, to: publishAt + WEEK, search }));
  const status: Status = drop?.status ?? 'draft';
  const published = status === 'published';
  const full = picks.length >= MAX_PICKS;
  const taken = new Set(picks.map((p) => `${p.kind}:${p.id}`));
  const open = candidates?.filter((c) => !taken.has(`${c.kind}:${c.id}`)) ?? [];

  const persist = () =>
    save({
      dropId: drop?._id,
      citySlug,
      title,
      intro: intro.trim() || undefined,
      publishAt,
      items: picks.map(({ kind, id, blurb }) => ({ kind, id, blurb })),
    });
  /** Every action saves first, so what is scheduled or sent is what is on screen. */
  const act = (after: ((dropId: Id<'drops'>) => Promise<unknown>) | undefined, doneText: (result: unknown) => string) =>
    run(async () => {
      const dropId = await persist();
      const result = await after?.(dropId);
      if (!drop) swap(dropId);
      return result;
    }, doneText);
  const move = (i: number, by: number) => {
    const next = [...picks];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setPicks(next);
  };
  const patch = (i: number, blurb: string) => setPicks(picks.map((p, j) => (j === i ? { ...p, blurb } : p)));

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

      {/* The drop in the order and shape guests get it: each pick is its sentence over its card, changed right here. */}
      <SectionHeader title={t('manage.admin.picks', { count: picks.length, max: MAX_PICKS })} />
      {picks.length === 0 ? <Message icon="drop" title={t('manage.admin.picksEmpty')} /> : null}
      {picks.map((p, i) => (
        <Appear key={`${p.kind}:${p.id}`}>
          <Section>
            {p.missing ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg }}>
                <Icon name="warning" size="inline" color={colors.destructive} />
                <ThemedText variant="subhead" tone="destructive" style={{ flex: 1 }}>
                  {t('manage.admin.pickMissing')}
                </ThemedText>
              </View>
            ) : null}
            <Field label={t('manage.more.drop.blurbOf', { n: i + 1 })} value={p.blurb} onChangeText={(text) => patch(i, text)} multiline maxLength={200} />
            <View style={{ padding: space.lg }}>
              <PickCard pick={p} />
            </View>
            <Actions style={{ padding: space.lg }}>
              {i > 0 ? <Button variant="tonal" label={t('manage.admin.moveUp')} onPress={() => move(i, -1)} /> : null}
              {i < picks.length - 1 ? <Button variant="tonal" label={t('manage.admin.moveDown')} onPress={() => move(i, 1)} /> : null}
              <Button variant="plain" tone="destructive" icon="trash" label={t('manage.admin.removePick')} onPress={() => setPicks(picks.filter((_, j) => j !== i))} />
            </Actions>
          </Section>
        </Appear>
      ))}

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
            key={`${c.kind}:${c.id}`}
            thumb={<ThumbIcon icon={c.kind === 'event' ? 'calendar' : 'place'} />}
            title={c.title}
            subtitle={when(c)}
            badges={[{ label: t(`kind.${c.kind}`), tone: 'muted' }, c.hasDeal && { label: t('deal.heading'), tone: 'default' }]}
            trailing={full ? undefined : <Button variant="tonal" icon="add" label={t('manage.admin.addPick')} onPress={() => setPicks([...picks, { kind: c.kind, id: c.id, title: c.title, startsAt: c.startsAt, placeName: c.placeName, blurb: '', missing: false }])} />}
          />
        ))}
      </Section>

      <Submit label={t(published ? 'manage.shell.save' : 'manage.admin.saveDraft')} busy={busy} error={error} onPress={() => act(undefined, () => t('manage.admin.saved'))} />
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
  if (!isNew && !drop) return <NotFound back={t('manage.shell.notice.back')} onBack={() => done(true)} />;
  // Mounted once loaded, so the fields start from the stored values; the status in the key resets it after publish.
  return <Editor key={drop ? `${drop._id}:${drop.status}` : 'new'} drop={drop ?? undefined} slot={slot ?? now} swap={swap} done={done} />;
}

function List({ initial }: { initial?: string }) {
  const { wide, selected, open, swap, done } = useSelection(initial, (id) => `/manage/admin/drop/${id}`);
  const { slug } = useCity();
  const drops = useQuery(api.drop.adminList, { citySlug: slug });
  return (
    <AdminScreen
      title={t('manage.admin.nav.drop')}
      section="drop"
      accessory={<Button variant="tonal" icon="add" label={t('manage.admin.new')} onPress={() => open('new')} />}
      detail={selected ? <DropPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!drops ? (
        <ListSkeleton rows={4} />
      ) : drops.length === 0 ? (
        <Message icon="drop" title={t('manage.admin.noDrops')} body={t('manage.admin.noDropsBody')} action={{ label: t('manage.admin.newDrop'), onPress: () => open('new') }} />
      ) : (
        <Section>
          {drops.map((d, i) => (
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
