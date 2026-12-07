// "Stimmt was nicht?" in the dashboard (docs/tech/LEGAL.md#reports): the admin's open reports and a venue's own.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatAgo, formatDate } from '@/utils/format';

import { ReasonSheet, useRowAction } from './admin/actions';
import { Actions } from './page';

export type OpenReports = FunctionReturnType<typeof api.reports.open>;

const reasonOf = (r: { reason: string; kind?: string }) => t(`report.${r.kind === 'round' ? 'round' : 'reason'}.${r.reason}`, { defaultValue: r.reason });
const lines = (...parts: (string | null | false)[]) => parts.filter(Boolean).join('\n') || undefined;

/**
 * Admin queue: each open report links to the public page and closes with "Erledigt". Nothing is hidden by a report.
 * A round report is about a person: it can also close the round and block that account (docs/tech/SOCIAL.md).
 */
export function AdminReports({ reports }: { reports: OpenReports | undefined }) {
  const router = useRouter();
  const run = useRowAction();
  const resolve = useMutation(api.reports.resolve).withOptimisticUpdate((store, { id }) => {
    const open = store.getQuery(api.reports.open, {});
    if (open) store.setQuery(api.reports.open, {}, open.filter((r) => r._id !== id));
  });
  const closeRound = useMutation(api.rounds.adminClose);
  const banUser = useMutation(api.adminContent.banUser);
  const [banning, setBanning] = useState<{ userId: Id<'users'>; name: string; preset: string }>();
  if (!reports?.length) return null;
  return (
    // The last report closed: the block fades out and the queue below glides up.
    <Appear style={{ gap: space.md }}>
      <SectionHeader title={`${t('report.admin.title')} (${reports.length})`} />
      {reports.map((r) => {
        const done = (
          <Button variant="tonal" icon="check" label={t('report.admin.done')} style={{ flexGrow: 1 }} onPress={() => run(() => resolve({ id: r._id }), t('report.admin.doneToast'))} />
        );
        if (!r.round)
          return (
            <Appear key={r._id}>
              <Section>
                <ListRow
                  meta={`${reasonOf(r)} · ${formatDate(r._creationTime)}`}
                  title={r.title ?? t('report.admin.gone')}
                  subtitle={lines(r.note && `„${r.note}“`, r.email && t('report.admin.replyTo', { email: r.email }))}
                  accessibilityRole="link"
                  onPress={r.title ? () => router.push(`/${r.kind === 'event' ? 'e' : 'p'}/${r.targetId}` as Href) : undefined}
                />
                <Actions style={{ padding: space.lg }}>{done}</Actions>
              </Section>
            </Appear>
          );
        const { aboutId, aboutBanned, byName, roundId, eventId } = r.round;
        const name: string = r.round.aboutName ?? t('report.admin.deletedAccount');
        return (
          <Appear key={r._id}>
            <Section>
              <ListRow
                meta={`${reasonOf(r)} · ${formatDate(r._creationTime)}`}
                title={t('report.admin.roundAbout', { name })}
                subtitle={lines(r.title, r.note && `„${r.note}“`, t('report.admin.reportedBy', { name: byName ?? t('report.admin.deletedAccount') }))}
                accessibilityRole={eventId ? 'link' : undefined}
                onPress={eventId ? () => router.push(`/e/${eventId}` as Href) : undefined}
              />
              <Actions style={{ padding: space.lg }}>
                {done}
                {roundId ? (
                  <Button
                    variant="plain"
                    tone="destructive"
                    label={t('report.admin.closeRound')}
                    onPress={() =>
                      confirm({
                        title: t('report.admin.closeRoundConfirm'),
                        body: t('report.admin.closeRoundBody'),
                        action: t('report.admin.closeRound'),
                        onConfirm: () => run(() => closeRound({ roundId }), t('report.admin.roundClosed')),
                      })
                    }
                  />
                ) : null}
                {aboutId && !aboutBanned ? (
                  <Button
                    variant="plain"
                    tone="destructive"
                    icon="shield"
                    label={t('report.admin.ban')}
                    onPress={() => setBanning({ userId: aboutId, name, preset: t('report.admin.banPreset', { reason: reasonOf(r) }) })}
                  />
                ) : null}
              </Actions>
            </Section>
          </Appear>
        );
      })}
      {banning ? (
        // The ban sheet of /manage/admin/users, with this report as the first reason. Account only (full=false); blocking the devices stays there.
        <ReasonSheet
          title={t('manage.admin.banTitle', { name: banning.name })}
          presets={[banning.preset, t('manage.admin.banReasons.harassment')]}
          action={t('manage.admin.ban')}
          hint={t('manage.admin.banHint')}
          onClose={() => setBanning(undefined)}
          onSubmit={(reason) => {
            setBanning(undefined);
            run(() => banUser({ userId: banning.userId, reason: reason ?? '', full: false }), t('manage.admin.bannedDone'));
          }}
        />
      ) : null}
    </Appear>
  );
}

/** A venue's open reports about its own places and events (never DSA notices, never who reported). A row opens the item's form. */
export function VenueReports({ org }: { org: string }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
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
            meta={`${reasonOf(r)} · ${formatAgo(r._creationTime, now)}`}
            title={r.title}
            subtitle={r.note ? `„${r.note}“` : undefined}
            // An event's form is a page of the Programm tab: it lands over that tab's root, so there is a way back.
            onPress={() => router.push(`/manage/${org}/${r.kind}/${r.targetId}` as Href, { withAnchor: true })}
          />
        ))}
      </Section>
    </Appear>
  );
}
