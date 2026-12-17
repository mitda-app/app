// Picked events and places in an editor's own order, shared by the Drop editor (drop.tsx) and the list editor
// (guides.tsx): a pick's row, its sheet, the count down a list, and the search that adds one.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatShort } from '@/utils/format';

import { dots, ItemRow, ListSkeleton, SearchField, ThumbIcon } from './panes';

export type Picked = { kind: 'event' | 'place'; id: string; title: string | null; startsAt: number | null; placeName: string | null; missing: boolean };
export type Candidate = FunctionReturnType<typeof api.drop.candidates>[number];

const SHOWN_CANDIDATES = 12;

export const keyOf = (p: { kind: string; id: string }) => `${p.kind}:${p.id}`;
export const when = (pick: { startsAt: number | null; placeName: string | null }) =>
  [pick.startsAt != null && formatShort(pick.startsAt), pick.placeName].filter(Boolean).join(' · ') || undefined;
/** A candidate as a fresh pick, without its sentence. */
export const pickOf = (c: Candidate): Picked => ({ kind: c.kind, id: c.id, title: c.title, startsAt: c.startsAt, placeName: c.placeName, missing: false });

/** A pick in the editor's list, to read: its place in the order, what it is, the sentence written for it (`line`). A tap opens its sheet. */
export function PickRow({ pick, index, line, onPress }: { pick: Picked; index: number; line: string; onPress: () => void }) {
  return (
    <ListRow
      leading={<ThumbIcon icon={pick.missing ? 'warning' : pick.kind === 'event' ? 'calendar' : 'place'} />}
      meta={dots(String(index + 1), when(pick))}
      title={pick.title ?? t('manage.admin.pickGone')}
      subtitle={pick.missing ? t('manage.admin.pickMissing') : line}
      accessory="edit"
      onPress={onPress}
    />
  );
}

/**
 * One pick on its own surface: `children` are its fields and its place in the order, then the way to take it out.
 * What is typed goes straight into the editor's draft, so swiping the sheet away loses nothing; the editor's own buttons save.
 */
export function PickSheet({ pick, onRemove, onClose, children }: { pick: Picked; onRemove: () => void; onClose: () => void; children: ReactNode }) {
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={pick.title ?? t('manage.admin.pickGone')}
        body={pick.missing ? t('manage.admin.pickMissing') : when(pick)}
        actions={
          <>
            <Button label={t('common.done')} onPress={onClose} />
            <Button variant="plain" tone="destructive" icon="trash" label={t('common.remove')} onPress={onRemove} />
          </>
        }>
        {children}
      </Sheet>
    </RouteSheet>
  );
}

/** How full it is: "5 / 7" over `label`, so the column lines up down the list. `spoken`: the same for a screen reader. */
export function PickCount({ count, max, label, spoken }: { count: number; max: number; label: string; spoken: string }) {
  return (
    <View accessible accessibilityLabel={spoken} style={{ alignItems: 'flex-end' }}>
      <ThemedText variant="label" style={{ fontVariant: ['tabular-nums'] }}>
        {`${count} / ${max}`}
      </ThemedText>
      <ThemedText variant="caption" tone="secondaryLabel">
        {label}
      </ThemedText>
    </View>
  );
}

/**
 * What can still go in: the events between `from` and `to` and every published place, with its own search. Its own
 * component, so typing in the search (or in the editor's title) re-renders these rows only when they change.
 * `full`: what to say once `max` is reached; `empty`: when nothing is found.
 */
export function Candidates({ citySlug, from, to, picks, max, title, full, empty, onAdd }: { citySlug: string; from: number; to: number; picks: readonly { kind: string; id: string }[]; max: number; title: string; full: string; empty: string; onAdd: (c: Candidate) => void }) {
  const [search, setSearch] = useState('');
  // Another search or window keeps the rows until the new ones are in.
  const candidates = useKept(useQuery(api.drop.candidates, { citySlug, from, to, search }));
  const isFull = picks.length >= max;
  const taken = new Set(picks.map(keyOf));
  const open = candidates?.filter((c) => !taken.has(keyOf(c))) ?? [];
  return (
    <Section title={title} footer={isFull ? full : open.length > SHOWN_CANDIDATES ? t('manage.admin.candidatesMore') : undefined}>
      <View style={{ padding: space.lg }}>
        <SearchField label={t('manage.admin.search.candidates')} onSearch={setSearch} />
      </View>
      {!candidates ? (
        <View style={{ padding: space.lg }}>
          <ListSkeleton rows={3} />
        </View>
      ) : open.length === 0 ? (
        <Message icon="search" title={empty} />
      ) : null}
      {open.slice(0, SHOWN_CANDIDATES).map((c) => (
        <ItemRow
          key={keyOf(c)}
          thumb={<ThumbIcon icon={c.kind === 'event' ? 'calendar' : 'place'} />}
          title={c.title}
          subtitle={when(c)}
          badges={[{ label: t(`kind.${c.kind}`), tone: 'muted' }, c.hasDeal && { label: t('deal.heading'), tone: 'default' }]}
          trailing={isFull ? undefined : <Button variant="tonal" icon="add" label={t('manage.admin.addPick')} onPress={() => onAdd(c)} />}
        />
      ))}
    </Section>
  );
}
