// "Stimmt was nicht?" in the dashboard (docs/tech/LEGAL.md#reports): a venue's own reports.
import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { t } from '@/i18n';
import { formatAgo } from '@/utils/format';

const reasonOf = (r: { reason: string; kind?: string }) => t(`report.${r.kind === 'round' ? 'round' : 'reason'}.${r.reason}`, { defaultValue: r.reason });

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
