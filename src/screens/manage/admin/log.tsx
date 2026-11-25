import { useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { t } from '@/i18n';
import { formatDate, formatShort } from '@/utils/format';

import { Page, PageSkeleton } from '../page';

/** /manage/admin/log: the latest audit rows, newest first. */
export function AdminLog() {
  const rows = useQuery(api.admin.auditLog, {});
  const title = t('manage.admin.log');
  if (!rows) {
    return (
      <Page title={title}>
        <PageSkeleton />
      </Page>
    );
  }
  if (rows.length === 0) {
    return (
      <Page title={title}>
        <Message icon="inbox" title={t('manage.admin.logEmpty')} />
      </Page>
    );
  }
  return (
    <Page title={title}>
      <Section>
        {rows.map((row) => (
          <ListRow
            key={row._id}
            title={row.action}
            subtitle={[
              [row.actorName ?? t('manage.admin.unknown'), row.asAdmin && t('manage.admin.asAdmin')].filter(Boolean).join(' '),
              `${formatDate(row._creationTime)}, ${formatShort(row._creationTime)}`,
              row.detail,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
      </Section>
    </Page>
  );
}
