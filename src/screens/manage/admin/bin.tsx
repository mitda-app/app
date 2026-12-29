// /manage/admin/bin (+ `?id=`): everything deleted, by us and by the Places' teams, for 30 days (docs/tech/BIN.md). The
// admin's one list with a kind filter; a row opens its panel: what it is, "Wiederherstellen", "Endgültig löschen".
import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ThumbIcon } from '@/components/form';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatStamp } from '@/utils/format';

import { BIN_ICON, binKindName, leftText, withText, type BinRow } from '../bin';
import { NotFound } from '../page';
import { Cells } from './inbox/kit';
import { ItemList } from './list';
import { AdminScreen, Dock, ListSkeleton, PaneHead, useSelection } from './panes';

const path = (id: string) => `/manage/admin/bin?id=${id}`;
const iconOf = (kind: string) => BIN_ICON[kind] ?? 'trash';

/** One row of the bin, opened: its facts, then the two ways out of the bin. */
function BinPane({ row, onBack }: { row: BinRow | undefined; onBack: (clear?: boolean) => void }) {
  const act = useRowAction();
  const restore = useMutation(api.bin.restore);
  const purge = useMutation(api.bin.purgeNow);
  const now = useNow();
  if (!row) return <NotFound back={t('bin.title')} onBack={() => onBack(true)} />;
  const going = row.purgeAt <= now;
  const gone = () => onBack(true);
  return (
    <>
      <PaneHead leading={<ThumbIcon icon={iconOf(row.kind)} />} kind={binKindName(row.kind)} title={row.title} line={leftText(row.purgeAt, now)} badge={going ? { label: t('bin.going'), tone: 'muted' } : null} />
      <Cells
        cells={[
          { label: t('bin.fact.who'), value: row.by ?? t('bin.nobody') },
          { label: t('bin.fact.when'), value: formatStamp(row.at) },
          { label: t('bin.fact.with'), value: withText(row.with), wide: true },
        ]}
      />
      {going ? null : (
        <Dock main={<Button icon="undo" label={t('bin.restore')} onPress={() => void act(() => restore({ binId: row._id }), t('bin.restoredTitle', { title: row.title })).then((ok) => ok && gone())} />}>
          <Button
            variant="tonal"
            tone="destructive"
            icon="trash"
            label={t('bin.purge')}
            onPress={() =>
              confirm({
                title: t('bin.purgeAsk', { title: row.title }),
                body: t('bin.purgeBody'),
                action: t('bin.purge'),
                onConfirm: () => void act(() => purge({ binId: row._id }), t('bin.purged')).then((ok) => ok && gone()),
              })
            }
          />
        </Dock>
      )}
    </>
  );
}

export function AdminBin() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { wide, selected, open, done } = useSelection(id, path);
  const rows = useQuery(api.bin.list, {});
  const now = useNow();
  const pane = selected ?? (wide ? undefined : id);
  const detail = pane && rows ? <BinPane key={pane} row={rows.find((r) => r._id === pane)} onBack={done} /> : null;
  if (!wide && pane) {
    return (
      <AdminScreen title={t('bin.title')} section="bin" opened>
        {detail ?? <ListSkeleton rows={3} />}
      </AdminScreen>
    );
  }
  const kinds = [...new Set(rows?.map((r) => r.kind))];
  return (
    <AdminScreen title={t('bin.title')} section="bin" detail={detail}>
      {!rows ? (
        <ListSkeleton />
      ) : (
        <ItemList
          names={{ line: t('bin.col.line'), with: t('bin.col.who'), when: t('bin.col.when') }}
          // A chip per kind only once there is more than one to tell apart.
          filters={kinds.length > 1 ? kinds.map((k) => ({ tag: k, label: binKindName(k) })) : []}
          selected={selected}
          empty={<Message icon="trash" title={t('bin.empty')} body={t('bin.emptyBody')} />}
          items={rows.map((r) => {
            const went = withText(r.with);
            return {
              key: r._id,
              lead: (small: boolean) => <ThumbIcon icon={iconOf(r.kind)} small={small} />,
              title: r.title,
              line: [leftText(r.purgeAt, now), went && t('bin.with', { list: went })].filter(Boolean).join(' · '),
              find: [binKindName(r.kind), r.by ?? ''].join(' '),
              // Who deleted it: a name, the way the history shows its sources.
              aside: (
                <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
                  {r.by ?? t('bin.nobody')}
                </ThemedText>
              ),
              when: formatStamp(r.at),
              at: r.at,
              badge: r.purgeAt <= now ? { label: t('bin.going'), tone: 'muted' as const } : null,
              tags: [r.kind],
              onPress: () => open(r._id),
            };
          })}
        />
      )}
    </AdminScreen>
  );
}
