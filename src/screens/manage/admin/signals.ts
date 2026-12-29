// What the admin has to hear of without opening a page (docs/tech/ADMIN.md "Rework v5"): what is broken, and how much
// waits where. The start page, the sidebar, Mehr and the phone's tabs read it on every page, so nothing here reads a
// whole list for a number; what a page asks too, it asks with the same arguments.
import { useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { HOUR, MIN } from '@convex/lib/time';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatAgo } from '@/utils/format';
import type { icons } from '@/constants/theme';

import { useMails } from './mails';
import type { PageKey } from './pages';
import { sourceCause, troubled } from './sources';
import { useJobs } from './watch';

/** Something that broke. `image`: a source that stands for one Place shows its picture. */
export type Problem = { key: string; page: PageKey; path: string; icon: keyof typeof icons; image?: string | null; title: string; line: string; badge: string };
/** What a page carries in the sidebar: `act` something broke there, `wait` something there waits for us. */
export type Signal = { kind: 'act' | 'wait'; count: number };

/** How much waits (the digest's lanes). New work arrives by itself; the clock only moves waits and days, so ten minutes are enough. */
function useDigest() {
  const now = queryClock(useNow(MIN), 10 * MIN);
  return useKept(useQuery(api.digest.today, { now }));
}

export function useSignals() {
  const digest = useDigest();
  const sources = useQuery(api.finds.sources, {});
  const { now, jobs } = useJobs();
  const ai = useKept(useQuery(api.ai.overview, { now: queryClock(useNow(), HOUR) }));
  const { slug } = useCity();
  const due = useKept(useQuery(api.outreach.dueCount, { citySlug: slug, now: queryClock(useNow(), HOUR) }), slug) ?? 0;
  const { mails } = useMails();
  const lost = mails?.rows.filter((m) => m.open).length ?? 0;

  const problems: Problem[] = [
    ...(jobs ?? [])
      .filter((j) => j.broken)
      .map((j) => ({ key: `job:${j.name}`, page: 'jobs' as const, path: '/manage/admin/jobs', icon: 'refresh' as const, title: j.label, line: [t('manage.watch.jobs.last', { ago: formatAgo(j.okAt, now) }), j.error].filter(Boolean).join(' · '), badge: t('manage.watch.jobs.late') })),
    ...(sources ?? [])
      .filter(troubled)
      .map((s) => ({ key: `source:${s._id}`, page: 'sources' as const, path: `/manage/admin/source/${s._id}`, icon: 'language' as const, image: s.image, title: s.name, line: sourceCause(s) ?? '', badge: t('manage.ai.source.stuck') })),
    ...(ai && ai.on && ai.cap > 0 && ai.today >= ai.cap ? [{ key: 'ai', page: 'ai' as const, path: '/manage/admin/ai', icon: 'ai' as const, title: t('manage.ai.title'), line: t('manage.ai.capped'), badge: t('manage.today.rests') }] : []),
    // One line for all of them: the page says which.
    ...(lost > 0 ? [{ key: 'mails', page: 'mails' as const, path: '/manage/admin/mails', icon: 'mail' as const, title: t('manage.mails.title'), line: t('manage.mails.lost', { count: lost }), badge: t('manage.mails.look') }] : []),
    ...(mails?.silent ? [{ key: 'mails:silent', page: 'mails' as const, path: '/manage/admin/mails', icon: 'mail' as const, title: t('manage.mails.silent'), line: t('manage.mails.silentBody'), badge: t('manage.mails.look') }] : []),
  ];

  const signals: Partial<Record<PageKey, Signal>> = {};
  const wait = (page: PageKey, count: number) => {
    if (count > 0) signals[page] = { kind: 'wait', count };
  };
  const messages = digest?.lanes.messages ?? 0;
  wait('inbox', (digest?.total ?? 0) - messages);
  wait('talk', messages);
  // Our move: a Place we asked and that is due for a second try.
  wait('outreach', due);
  for (const p of problems) signals[p.page] = { kind: 'act', count: (signals[p.page]?.kind === 'act' ? signals[p.page]!.count : 0) + 1 };

  return { ready: !!digest && !!sources && !!jobs && !!ai && !!mails, problems, signals, digest, sources, jobs, ai };
}

/** A signal in words: "1 hakt", "4 warten". */
export const signalText = ({ kind, count }: Signal) => t(`manage.today.signal.${kind}`, { count });
