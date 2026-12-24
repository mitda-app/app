// Two lists of Mehr that say what we would otherwise not hear of: the background jobs (docs/tech/ERRORS.md "Jobs") and
// the searches that found nothing (docs/tech/RANKING.md "Searches without a result").
import { useMutation, useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { IconButton } from '@/components/icon-button';
import { Message } from '@/components/screen-state';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatAgo } from '@/utils/format';

import { useRowAction } from './actions';
import { cols, ItemList } from './list';
import { AdminScreen, dots, ListSkeleton, ThumbIcon, useWide } from './panes';

const w = (key: string, options?: Record<string, unknown>) => t(`manage.watch.${key}`, options);

export function useJobs() {
  const now = queryClock(useNow());
  return { now, jobs: useKept(useQuery(api.jobs.list, { now })) };
}

/** /manage/admin/jobs: every background job with its last success, what stands still first with its error. */
export function AdminJobs() {
  const wide = useWide();
  const { now, jobs } = useJobs();
  const broken = jobs?.filter((j) => j.broken).length ?? 0;
  return (
    <AdminScreen title={w('jobs.title')} section="jobs" broad line={jobs?.length ? (broken ? w('jobs.broken', { count: broken }) : w('jobs.ok')) : undefined}>
      {!jobs ? (
        <ListSkeleton />
      ) : (
        <ItemList
          columns={cols(['name', 4], ['state', 5], ['last', 2])}
          filters={[
            { tag: 'bad', label: t('manage.frame.more.needs') },
            { tag: 'ok', label: t('manage.ai.source.runs') },
          ]}
          footer={w('jobs.hint')}
          empty={<Message icon="calm-blob" title={w('jobs.empty')} body={w('jobs.emptyBody')} />}
          items={jobs.map((j) => {
            // What runs is quiet: only trouble has a colour.
            const light = j.broken ? 'act' : j.error ? 'wait' : undefined;
            const last = formatAgo(j.okAt, now);
            return {
              key: j.name,
              lead: (small) => <ThumbIcon icon={j.broken ? 'warning' : j.error ? 'repair' : 'check'} light={light} small={small} />,
              title: j.label,
              line: wide ? (j.error ?? w('jobs.runs')) : dots(w('jobs.last', { ago: last }), j.error),
              cells: [last],
              sort: [undefined, undefined, -j.okAt],
              badge: j.broken ? { label: w('jobs.late'), tone: 'alert' } : j.error ? { label: w('jobs.failed'), tone: 'wait' } : null,
              tags: [j.broken || j.error ? 'bad' : 'ok'],
              group: j.broken || j.error ? t('manage.frame.more.needs') : t('manage.ai.source.runs'),
            };
          })}
        />
      )}
    </AdminScreen>
  );
}

export function useMisses() {
  const { slug } = useCity();
  const now = queryClock(useNow());
  return { slug, misses: useKept(useQuery(api.adminSearch.misses, { citySlug: slug, now }), slug) };
}

/** /manage/admin/misses: what people searched for and did not find in the last four weeks. The bin takes a word off the list. */
export function AdminMisses() {
  const run = useRowAction();
  const { slug, misses } = useMisses();
  const forget = useMutation(api.adminSearch.forgetMiss);
  return (
    <AdminScreen title={w('misses.title')} section="misses" broad>
      {!misses ? (
        <ListSkeleton />
      ) : (
        <ItemList
          columns={cols(['name', 4], ['month', 3], ['week', 2])}
          filters={[{ tag: 'week', label: t('manage.frame.col.week') }]}
          footer={w('misses.hint')}
          empty={<Message icon="calm-blob" title={w('misses.empty')} body={w('misses.emptyBody')} />}
          items={misses.map((m) => ({
            key: m.text,
            lead: (small) => <ThumbIcon icon="empty" small={small} />,
            title: m.text,
            line: w('misses.total', { count: m.total }),
            cells: [m.week > 0 ? w('misses.week', { count: m.week }) : ''],
            sort: [undefined, m.total, m.week || undefined],
            tags: m.week > 0 ? ['week'] : [],
            trailing: <IconButton variant="plain" icon="trash" iconSize="body" label={w('misses.forget', { text: m.text })} onPress={() => void run(() => forget({ citySlug: slug, text: m.text }), w('misses.forgotten'))} />,
          }))}
        />
      )}
    </AdminScreen>
  );
}
