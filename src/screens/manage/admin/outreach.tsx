// Akquise: winning Places before launch (docs/tech/OUTREACH.md). The data of the list and of an opened Place; what
// they look like is in outreach-list.tsx, outreach-pane.tsx and outreach-sheets.tsx, which take it as props.
import { useMutation, useQuery } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { HOUR, MIN } from '@convex/lib/time';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { firstName, useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { NotFound } from '../page';
import { OutreachListView } from './outreach-list';
import { OutreachPaneView } from './outreach-pane';
import { AdminScreen, ListOrDetail, ListSkeleton, useSelection, type PaneProps } from './panes';

const path = (id: string) => `/manage/admin/outreach/${id}`;

/**
 * The city's Places and where each stands, live. The list and an opened Place send the same `now` and share one
 * subscription: the full hour, as what is due counts in days; `now` itself is for "vor 2 Tagen". The last answer stays while the clock
 * moves on: an opened Place holds the mail being written.
 */
function useOutreach() {
  const { slug } = useCity();
  const now = queryClock(useNow(MIN), MIN);
  return { now, data: useKept(useQuery(api.outreach.list, { citySlug: slug, now: queryClock(now, HOUR) }), slug) };
}

function Pane({ id, done }: PaneProps) {
  const { data } = useOutreach();
  const detail = useQuery(api.outreach.detail, { placeId: id });
  const ensure = useMutation(api.outreach.ensure);
  const asked = useMutation(api.outreach.asked);
  const record = useMutation(api.outreach.record);
  const keep = useMutation(api.outreach.keep);
  const mail = useMutation(api.outreach.mail);
  const me = useMe();
  // The Place's row and its code are made the first time an admin opens it; the detail then arrives with the code.
  const missing = detail?.code === null;
  useEffect(() => {
    if (missing) void ensure({ placeId: id }).catch(() => {}); // a failure leaves the link out and the button off; opening it again tries again
  }, [missing, id, ensure]);

  const place = data?.places.find((p) => p.placeId === id);
  if (!data || detail === undefined) return <ListSkeleton rows={4} />;
  if (!place || !detail) return <NotFound back={t('manage.outreach.title')} onBack={() => done(true)} />;
  return (
    <OutreachPaneView
      place={place}
      detail={detail}
      me={firstName(me?.name ?? undefined) ?? '…'}
      onAsked={(channel) => asked({ placeId: id, channel })}
      onMail={(draft) => mail({ placeId: id, ...draft })}
      onRecord={(answer) => record({ placeId: id, ...answer })}
      onKeep={(fields) => keep({ placeId: id, ...fields })}
    />
  );
}

function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const { data, now } = useOutreach();
  return (
    <AdminScreen title={t('manage.outreach.title')} section="outreach" line={data && t('manage.outreach.line', { yes: data.counts.yes + data.counts.account, all: data.places.length, account: data.counts.account })} thing={selected ? { kind: 'place', id: selected } : undefined} detail={selected ? <Pane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!data ? <ListSkeleton rows={5} /> : <OutreachListView data={data} selected={selected} onOpen={open} now={now} />}
    </AdminScreen>
  );
}

/** /manage/admin/outreach (+ /manage/admin/outreach/<placeId>): who stands where, and the Place with its next step. */
export function AdminOutreach({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="outreach" kind="place" title={t('manage.outreach.title')} pane={Pane} list={<List initial={selected} />} />;
}
