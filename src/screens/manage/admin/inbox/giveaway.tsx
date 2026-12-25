// review: a new Place's giveaway that waits for our yes (docs/tech/GIVEAWAYS.md).
import { useState } from 'react';

import type { Id } from '@convex/_generated/dataModel';
import { latestDraw, OPEN_MIN } from '@convex/lib/giveaway';
import { ThemedText } from '@/components/themed-text';
import { t } from '@/i18n';
import { formatDateTime } from '@/utils/format';

import { Tile } from '../../tile';
import { useRowAction } from '../actions';
import { ThumbIcon } from '../panes';
import { useDecisions } from './decide';
import { Cells, Decide, WordsSheet, type KindProps } from './kit';

const x = (key: string) => t(`manage.inbox.giveaway.${key}`);

/** What there is to win, who may enter, when it is drawn. "Freigeben" starts it, a no goes back with what to change. */
export function GiveawayCard({ entry, onDecided, onKeys, wide, locked, clock }: KindProps<'giveaway'> & { clock: number }) {
  const run = useRowAction();
  const { giveaway } = useDecisions();
  const [asking, setAsking] = useState(false);
  const g = entry.card;
  const decide = (accept: boolean, reason?: string) => {
    onDecided();
    void run(() => giveaway({ id: entry.id as Id<'giveaways'>, accept, reason }), accept ? x('approved') : t('manage.inbox.returned'));
  };
  // It waited for us (convex/giveaways.ts `review`): a yes moves the draw to a day from now, if the event leaves room.
  const note = clock + OPEN_MIN > latestDraw(g.startsAt) ? 'late' : g.drawAt < clock + OPEN_MIN ? 'moves' : null;
  return (
    <>
      <Tile leading={<ThumbIcon icon="tickets" />} title={`${g.count} ${g.prize}`} subtitle={entry.title} kind={t('manage.inbox.kind.giveaway')}>
        <Cells
          cells={[
            { label: x('prize'), value: [`${g.count} ${g.prize}`, g.detail].filter(Boolean).join('\n'), wide: true, lines: 4 },
            g.plus !== null && { label: x('plus'), value: g.plus, wide: true, lines: 4 },
            { label: x('event'), value: formatDateTime(g.startsAt) },
            { label: x('draw'), value: formatDateTime(g.drawAt) },
            { label: x('group'), value: String(g.maxGroup) },
            { label: t('manage.inbox.cell.age'), value: g.ageMin ? t('feed.age', { age: g.ageMin }) : t('manage.giveaway.noAge') },
            g.extra !== null && { label: x('extra'), value: g.extra, wide: true, lines: 4 },
          ]}
        />
        {note ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {x(note)}
          </ThemedText>
        ) : null}
        <Decide
          locked={locked}
          onKeys={onKeys}
          wide={wide}
          lead={note === 'late' ? 'no' : undefined}
          main={{ label: t('manage.admin.approve'), run: () => decide(true) }}
          no={{ label: t('manage.inbox.return'), run: () => setAsking(true) }}
        />
      </Tile>
      {asking && !locked ? (
        <WordsSheet
          title={t('manage.inbox.returnTitle')}
          hint={t('manage.inbox.returnHint')}
          action={t('manage.inbox.return')}
          fill={{ venue: entry.venue?.name, title: entry.title }}
          required
          onSubmit={(reason) => decide(false, reason)}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </>
  );
}
