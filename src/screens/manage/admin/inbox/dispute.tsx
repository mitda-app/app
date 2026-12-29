// report: a group a Place says was not there (docs/tech/MANAGE.md "Objections").
import type { Id } from '@convex/_generated/dataModel';
import { ThumbIcon } from '@/components/form';
import { t } from '@/i18n';
import { formatDateTime } from '@/utils/format';

import { Tile } from '../../tile';
import { useDecisions, useSettle } from './decide';
import { Cells, Decide, type KindProps } from './kit';

const x = (key: string, options?: object) => t(`manage.inbox.dispute.${key}`, options);

/** What the Place says against what the guest typed, and how often this Place objects. "Zählt nicht" agrees with it. */
export function DisputeCard({ entry, onDecided, onBack, onKeys, wide, locked }: KindProps<'dispute'>) {
  const settle = useSettle({ entry, onDecided, onBack });
  const { judge } = useDecisions();
  const r = entry.card;
  const decide = (counts: boolean) => settle(x(counts ? 'counted' : 'struck'), () => judge({ id: entry.id as Id<'redemptions'>, counts }), !counts);
  return (
    <Tile leading={<ThumbIcon icon="group" />} title={entry.title} subtitle={entry.venue?.name} kind={t('manage.inbox.kind.dispute')}>
      <Cells
        cells={[
          { label: x('reason'), value: t(`manage.shell.redemptions.dispute.reason.${r.reason}`) },
          { label: x('group'), value: t('manage.shell.redemptions.group', { count: r.groupSize }) },
          { label: x('when'), value: formatDateTime(r.time) },
          { label: x('where'), value: r.placeName },
          { label: x('location'), value: x(r.unsure ? 'unsure' : 'fine') },
          { label: x('rate'), value: x('rateValue', { disputes: r.disputes, groups: r.groups }), wide: true },
        ]}
      />
      <Decide locked={locked} onKeys={onKeys} wide={wide} main={{ label: x('strike'), run: () => decide(false) }} no={{ label: x('count'), run: () => decide(true) }} />
    </Tile>
  );
}
