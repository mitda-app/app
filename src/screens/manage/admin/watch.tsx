// Two lists of Mehr that say what we would otherwise not hear of: the background jobs (docs/tech/ERRORS.md "Jobs") and
// the searches that found nothing (docs/tech/RANKING.md "Searches without a result").
import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { JOBS } from '@convex/lib/jobs';
import { DAY, HOUR, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ListRow, Section, ThumbIcon, type BadgeSpec } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Message } from '@/components/screen-state';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatAgo, formatStamp } from '@/utils/format';

import { Block, NotFound } from '../page';
import { Fact, Facts } from '../tile';
import { ItemList } from './list';
import { AdminScreen, Dock, dots, ListOrDetail, ListSkeleton, PaneHead, useSelection, type PaneProps } from './panes';
import { kindName, RelPicture, useOpenThing } from './thing';

const w = (key: string, options?: Record<string, unknown>) => t(`manage.watch.${key}`, options);
const x = (key: string, options?: Record<string, unknown>) => t(`manage.thing.${key}`, options);

export function useJobs() {
  const now = queryClock(useNow());
  return { now, jobs: useKept(useQuery(api.jobs.list, { now })) };
}

const jobPath = (id: string) => `/manage/admin/jobs?id=${encodeURIComponent(id)}`;

/** /manage/admin/jobs (+ `?id=`): every background job with its last success, what stands still first with its error. */
export function AdminJobs() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ListOrDetail selected={id} path={jobPath} section="jobs" kind="job" title={kindName('job')} pane={JobPane} list={<Jobs initial={id} />} />;
}

function Jobs({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, jobPath);
  const { now, jobs } = useJobs();
  return (
    <AdminScreen title={w('jobs.title')} section="jobs" thing={selected ? { kind: 'job', id: selected } : undefined} detail={selected ? <JobPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!jobs ? (
        <ListSkeleton />
      ) : (
        <ItemList
          filters={[{ tag: 'ok', label: t('manage.ai.source.runs') }]}
          selected={selected}
          footer={w('jobs.hint')}
          empty={<Message icon="calm-blob" title={w('jobs.empty')} body={w('jobs.emptyBody')} />}
          items={jobs.map((j) => ({
            key: j.name,
            lead: (small) => <JobIcon job={j} small={small} />,
            title: j.label,
            line: j.error ?? w('jobs.runs'),
            when: formatAgo(j.okAt, now),
            at: j.okAt,
            badge: jobBadge(j),
            tags: [j.broken || j.error ? '' : 'ok'],
            onPress: () => open(j.name),
          }))}
        />
      )}
    </AdminScreen>
  );
}

type Job = { broken: boolean; error: string | null };
// What runs is quiet: only trouble has a colour.
const JobIcon = ({ job, small }: { job: Job; small?: boolean }) => <ThumbIcon icon={job.broken ? 'warning' : job.error ? 'repair' : 'check'} light={job.broken ? 'act' : job.error ? 'wait' : undefined} small={small} />;
const jobBadge = (j: Job): BadgeSpec | null => (j.broken ? { label: w('jobs.late'), tone: 'alert' } : j.error ? { label: w('jobs.failed'), tone: 'wait' } : null);

const every = (ms: number) => (ms >= DAY ? (ms > DAY ? x('job.week') : x('job.day')) : ms >= HOUR ? x('job.hour') : x('job.minutes', { count: ms / MIN }));

/** One job: how often it runs, when it last worked, its error, and "Jetzt starten" while it stands still. */
export function JobPane({ id, done }: PaneProps) {
  const run = useRowAction();
  const again = useMutation(api.jobs.again);
  const { now, jobs } = useJobs();
  const job = jobs?.find((j) => j.name === id);
  if (!jobs) return <ListSkeleton rows={3} />;
  if (!job) return <NotFound back={w('jobs.title')} onBack={() => done(true)} />;
  const stuck = job.broken || !!job.error;
  return (
    <>
      <PaneHead
        leading={<JobIcon job={job} />}
        title={job.label}
        line={w('jobs.last', { ago: formatAgo(job.okAt, now) })}
        badge={jobBadge(job)}
        note={stuck ? { text: job.error ?? w('jobs.late'), light: job.broken ? 'act' : 'wait' } : { text: x('job.runs'), light: 'ok' }}
      />
      <Facts>
        <Fact label={x('job.every')} value={every(JOBS[job.name].every)} />
        <Fact label={x('job.okAt')} value={formatStamp(job.okAt)} />
      </Facts>
      {stuck ? <Dock main={<Button icon="refresh" label={x('job.again')} onPress={() => void run(() => again({ name: job.name }), x('job.started'))} />} /> : null}
    </>
  );
}

export function useMisses() {
  const { slug } = useCity();
  const now = queryClock(useNow());
  return { slug, misses: useKept(useQuery(api.adminSearch.misses, { citySlug: slug, now }), slug) };
}

const missPath = (id: string) => `/manage/admin/misses?id=${encodeURIComponent(id)}`;

/** /manage/admin/misses (+ `?id=`): what people searched for and did not find in the last four weeks. The bin takes a word off the list. */
export function AdminMisses() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ListOrDetail selected={id} path={missPath} section="misses" kind="miss" title={kindName('miss')} pane={MissPane} list={<Misses initial={id} />} />;
}

function Misses({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, missPath);
  const run = useRowAction();
  const { slug, misses } = useMisses();
  const forget = useMutation(api.adminSearch.forgetMiss);
  return (
    <AdminScreen title={w('misses.title')} section="misses" thing={selected ? { kind: 'miss', id: selected } : undefined} detail={selected ? <MissPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!misses ? (
        <ListSkeleton />
      ) : (
        <ItemList
          filters={[{ tag: 'week', label: x('miss.week') }]}
          selected={selected}
          footer={w('misses.hint')}
          empty={<Message icon="calm-blob" title={w('misses.empty')} body={w('misses.emptyBody')} />}
          items={misses.map((m) => ({
            key: m.text,
            lead: (small) => <ThumbIcon icon="empty" small={small} />,
            title: m.text,
            line: [w('misses.total', { count: m.total }), m.week > 0 && w('misses.week', { count: m.week })].filter(Boolean).join(', '),
            tags: m.week > 0 ? ['week'] : [],
            trailing: <IconButton variant="plain" icon="trash" iconSize="body" label={w('misses.forget', { text: m.text })} onPress={() => void run(() => forget({ citySlug: slug, text: m.text }), w('misses.forgotten'))} />,
            onPress: () => open(m.text),
          }))}
        />
      )}
    </AdminScreen>
  );
}

/** One search nobody got an answer to: how often, what of ours might fit, and where it could come from. */
export function MissPane({ id, done }: PaneProps) {
  const router = useRouter();
  const run = useRowAction();
  const openThing = useOpenThing();
  const { slug, misses } = useMisses();
  const forget = useMutation(api.adminSearch.forgetMiss);
  const hits = useKept(useQuery(api.adminSearch.find, { text: id, now: queryClock(useNow()) }), id);
  const miss = misses?.find((m) => m.text === id);
  if (!misses) return <ListSkeleton rows={3} />;
  if (!miss) return <NotFound back={w('misses.title')} onBack={() => done(true)} />;
  return (
    <>
      <PaneHead leading={<ThumbIcon icon="empty" />} title={miss.text} line={x('miss.note')} />
      <Facts>
        <Fact label={x('miss.week')} value={String(miss.week)} />
        <Fact label={x('miss.month')} value={String(miss.total)} />
      </Facts>
      {hits ? (
        <Block title={x('miss.maybe')}>
          <Section>
            {hits.length === 0 ? <ListRow leading={<ThumbIcon icon="empty" small />} title={x('miss.nothing')} /> : null}
            {hits.slice(0, 6).map((h) => {
              const rel = { kind: h.kind, id: h.id, title: h.title, image: h.image, categories: h.categories };
              return <ListRow key={`${h.kind}:${h.id}`} leading={<RelPicture rel={rel} small />} title={h.title} subtitle={dots(kindName(h.kind), h.subtitle)} accessibilityRole="link" onPress={() => openThing(rel)} />;
            })}
          </Section>
        </Block>
      ) : null}
      <Dock main={<Button icon="check" label={x('miss.done')} onPress={() => void run(() => forget({ citySlug: slug, text: miss.text }), w('misses.forgotten')).then((ok) => ok && done(true))} />}>
        <Button variant="tonal" icon="add" label={x('miss.source')} onPress={() => router.push('/manage/admin/source/new' as Href)} />
      </Dock>
    </>
  );
}
