// The bin on screen (docs/tech/BIN.md, convex/bin.ts): "Löschen" asks once and says the 30 days, the toast after it
// has "Rückgängig", and the team's own bin page in Mein Place. The admin's page is ./admin/bin.tsx.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ListRow, Section, ThumbIcon } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { StaggerIn } from '@/components/stagger-in';
import { useToast } from '@/components/toast';
import type { icons } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatStamp } from '@/utils/format';
import { errorText } from '@/utils/manage-error';

import { DangerButton, ListSkeleton, Page } from './page';

export type BinRow = FunctionReturnType<typeof api.bin.list>[number];

export const BIN_ICON: Record<string, keyof typeof icons> = {
  place: 'place', event: 'calendar', series: 'repeat', deal: 'deal', announcement: 'bell', campaign: 'catBar', drop: 'drop', guide: 'list', author: 'person', link: 'link', source: 'language', aiRule: 'ai', savedReply: 'feedback',
};
export const binKindName = (kind: string) => t(`bin.kind.${kind}`, { defaultValue: kind });

/** "In 12 Tagen endgültig weg", or that the daily job (or "Endgültig löschen") is at it right now. */
export const leftText = (purgeAt: number, now: number) => (purgeAt <= now ? t('bin.going') : t('bin.left', { count: Math.max(1, Math.ceil((purgeAt - now) / DAY)) }));

/** What went into the bin with it: "12 Events, 1 Deal". */
export const withText = (counts: Record<string, number>) =>
  Object.entries(counts)
    .map(([kind, count]) => t(`bin.count.${kind in COUNTED ? kind : 'other'}`, { count }))
    .join(', ');
const COUNTED = { event: 1, series: 1, deal: 1 };

/** The binned row's id out of a remove mutation's answer; older answers had none, so no undo then. */
const binIdOf = (r: unknown) => (r && typeof r === 'object' && 'binId' in r && typeof r.binId === 'string' ? r.binId : undefined);

/**
 * After a delete: the toast that says it is in the bin, with "Rückgängig" (the toast's own undo) that takes it out
 * again. Call it with the remove mutation's answer, e.g. as `run(…, (r) => binned(r))`.
 */
export function useBinned() {
  const toast = useToast();
  const restore = useMutation(api.bin.restore);
  return (r: unknown) => {
    const binId = binIdOf(r);
    const undo = binId ? () => void restore({ binId }).then(() => toast.show(t('bin.restored')), (e: unknown) => toast.show(errorText(e))) : undefined;
    toast.show(t('bin.done'), undo ? { undo } : undefined);
  };
}

/** What the ask says of an event that is out, or a series: who hears that it is off, and the 30 days. */
export const binBody = (tells: 'event' | 'series') => `${t(`bin.tells.${tells}`)} ${t('bin.body')}`;

/** The one ask before "Löschen": what goes, and that it waits 30 days in the bin. */
export const askBin = ({ title, body, onConfirm }: { title: string; body?: string; onConfirm: () => void }) => confirm({ title: t('bin.ask', { title }), body: body ?? t('bin.body'), action: t('bin.delete'), onConfirm });

/** "Löschen" for a thing that has no remove mutation of its own (a Place, an admin's event, deal or series): straight into the bin. */
export function BinButton({ kind, id, title, body = kind === 'series' ? binBody('series') : undefined, onDone }: { kind: string; id: string; title: string; body?: string; onDone?: () => void }) {
  const act = useRowAction();
  const put = useMutation(api.bin.put);
  const binned = useBinned();
  return (
    <DangerButton
      label={t('bin.delete')}
      onPress={() => askBin({ title, body, onConfirm: () => void act(() => put({ kind, id }), (r) => void binned(r)).then((ok) => ok && onDone?.()) })}
    />
  );
}

/**
 * A row of the bin, opened: what it is, then "Wiederherstellen", or one step further "Endgültig löschen" (asked in the
 * same sheet). Mein Place; the admin's is a panel (./admin/bin.tsx).
 */
function BinSheet({ row, onClose }: { row: BinRow; onClose: () => void }) {
  const restore = useMutation(api.bin.restore);
  const purge = useMutation(api.bin.purgeNow);
  const { busy, error, run } = useRun();
  const [asking, setAsking] = useState(false);
  const now = useNow();
  const go = (call: () => Promise<unknown>, done: string) => void run(call, done).then((ok) => ok && onClose());
  return (
    <RouteSheet onClose={onClose}>
      {asking ? (
        <Sheet
          title={t('bin.purgeAsk', { title: row.title })}
          body={t('bin.purgeBody')}
          onBack={() => setAsking(false)}
          status={{ text: error, error: true }}
          actions={<Button variant="tonal" tone="destructive" icon="trash" label={t('bin.purge')} busy={busy} onPress={() => go(() => purge({ binId: row._id }), t('bin.purged'))} />}
        />
      ) : (
        <Sheet
          title={row.title}
          body={[binKindName(row.kind), leftText(row.purgeAt, now), row.by && t('bin.by', { who: row.by }), Object.keys(row.with).length > 0 && t('bin.with', { list: withText(row.with) })].filter(Boolean).join(' · ')}
          status={{ text: error, error: true }}
          actions={
            <>
              <Button icon="undo" label={t('bin.restore')} busy={busy} onPress={() => go(() => restore({ binId: row._id }), t('bin.restoredTitle', { title: row.title }))} />
              <Button variant="plain" tone="destructive" label={t('bin.purge')} onPress={() => setAsking(true)} />
            </>
          }
        />
      )}
    </RouteSheet>
  );
}

/** /manage/[org]/bin: what the team deleted (its events, series and deals, and what an admin deleted of theirs), newest first. */
export function TeamBin({ org }: { org: string }) {
  const rows = useQuery(api.bin.list, { organizerId: org });
  const [open, setOpen] = useState<string>();
  const now = useNow();
  const row = rows?.find((r) => r._id === open);
  return (
    <Page title={t('bin.title')}>
      {!rows ? (
        <ListSkeleton rows={3} thumb={false} />
      ) : rows.length === 0 ? (
        <Message icon="trash" title={t('bin.empty')} body={t('bin.emptyBody')} />
      ) : (
        <Section>
          {rows.map((r, i) => (
            <StaggerIn key={r._id} index={i}>
              <ListRow
                leading={<ThumbIcon icon={BIN_ICON[r.kind] ?? 'trash'} />}
                title={r.title}
                subtitle={[leftText(r.purgeAt, now), r.by ? t('bin.by', { who: r.by }) : formatStamp(r.at)].join(' · ')}
                meta={binKindName(r.kind)}
                onPress={() => setOpen(r._id)}
              />
            </StaggerIn>
          ))}
        </Section>
      )}
      {row ? <BinSheet key={row._id} row={row} onClose={() => setOpen(undefined)} /> : null}
    </Page>
  );
}
