// "Stimmt was nicht?" in the dashboard (docs/tech/LEGAL.md#reports): the admin's open reports and a venue's own.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { useRowAction } from './admin/actions';
import { Actions } from './page';

export type OpenReports = FunctionReturnType<typeof api.reports.open>;

const reasonOf = (r: { reason: string }) => t(`report.reason.${r.reason}`, { defaultValue: r.reason });
const lines = (...parts: (string | null | false)[]) => parts.filter(Boolean).join('\n') || undefined;

/** Admin queue: each open report links to the public page and closes with "Erledigt". Nothing is hidden by a report. */
export function AdminReports({ reports }: { reports: OpenReports | undefined }) {
  const router = useRouter();
  const run = useRowAction();
  const resolve = useMutation(api.reports.resolve).withOptimisticUpdate((store, { id }) => {
    const open = store.getQuery(api.reports.open, {});
    if (open) store.setQuery(api.reports.open, {}, open.filter((r) => r._id !== id));
  });
  if (!reports?.length) return null;
  return (
    // The last report closed: the block fades out and the queue below glides up.
    <Appear style={{ gap: space.md }}>
      <SectionHeader title={`${t('report.admin.title')} (${reports.length})`} />
      {reports.map((r) => (
        <Appear key={r._id}>
          <Section>
            <ListRow
              meta={`${reasonOf(r)} · ${formatDate(r._creationTime)}`}
              title={r.title ?? t('report.admin.gone')}
              subtitle={lines(r.note && `„${r.note}“`, r.email && t('report.admin.replyTo', { email: r.email }))}
              accessibilityRole="link"
              onPress={r.title ? () => router.push(`/${r.kind === 'event' ? 'e' : 'p'}/${r.targetId}` as Href) : undefined}
            />
            <Actions style={{ padding: space.lg }}>
              <Button variant="tonal" icon="check" label={t('report.admin.done')} style={{ flexGrow: 1 }} onPress={() => run(() => resolve({ id: r._id }), t('report.admin.doneToast'))} />
            </Actions>
          </Section>
        </Appear>
      ))}
    </Appear>
  );
}

/** A venue's open reports about its own places and events (never DSA notices, never who reported). A row opens the item's form. */
export function VenueReports({ org }: { org: string }) {
  const router = useRouter();
  const reports = useQuery(api.reports.forOrganizer, { organizerId: org as Id<'organizers'> });
  if (!reports?.length) return null;
  return (
    // They come with their own query, after the list: they fade in and the list glides down (activity.tsx).
    <Appear>
      <Section title={t('report.venue.title')} footer={t('report.venue.footer')}>
        {reports.map((r) => (
          <ListRow
            key={r._id}
            icon="warning"
            meta={`${reasonOf(r)} · ${formatDate(r._creationTime)}`}
            title={r.title}
            subtitle={r.note ? `„${r.note}“` : undefined}
            onPress={() => router.push(`/manage/${org}/${r.kind}/${r.targetId}` as Href)}
          />
        ))}
      </Section>
    </Appear>
  );
}
