// Akquise's list (docs/tech/OUTREACH.md "The admin: Akquise"): how far we are, then who is up today first and everyone
// else by their stage. A view: the data comes in as props.
import { t } from '@/i18n';
import { formatAgo } from '@/utils/format';

import { Thumb } from '../page';
import { ItemList } from './list';
import { lastLine, Meter, stageBadge } from './outreach-kit';
import { rowsOf, STAGES, type OutreachList } from './outreach-model';

const o = (key: string, options?: Record<string, unknown>) => t(`manage.outreach.${key}`, options);

/** What stands under the title of /manage/admin/outreach. `now`: the clock the list was asked with ("vor 2 Tagen"). */
export function OutreachListView({ data, selected, onOpen, now }: { data: OutreachList; selected?: string; onOpen: (placeId: string) => void; now: number }) {
  const { counts, places, today } = data;
  const up = rowsOf(places, today);
  const rest = STAGES.flatMap((stage) => rowsOf(places, today, stage)).filter((p) => !today.includes(p.placeId));
  return (
    <ItemList
      // The line under the title says the same: the bar is not read out a second time.
      top={<Meter value={places.length ? (counts.yes + counts.account) / places.length : 0} />}
      filters={[{ tag: 'today', label: o('today') }, ...STAGES.map((stage) => ({ tag: stage, label: o(`stage.${stage}`) }))]}
      selected={selected}
      items={[...up, ...rest].map((p, i) => {
        const at = p.answeredAt ?? p.askedAt;
        return {
          key: p.placeId,
          lead: (small) => <Thumb image={p.image} kind="place" seed={p.placeId} categories={p.category ? [p.category] : []} small={small} />,
          title: p.name,
          line: lastLine(p),
          when: at ? formatAgo(at, now) : undefined,
          at,
          badge: stageBadge(p),
          tags: [p.stage, i < up.length ? 'today' : ''],
          onPress: () => onOpen(p.placeId),
        };
      })}
    />
  );
}
