// Mehr → Mails: every mail we sent in the last 30 days and what became of it (docs/tech/MAIL.md "What became of a mail").
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { isTrouble } from '@convex/lib/mailState';
import { Button } from '@/components/button';
import type { BadgeSpec } from '@/components/form';
import { ThumbIcon } from '@/components/form';
import { Message } from '@/components/screen-state';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { storeUrls } from '@/utils/app-links';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { formatAgo, formatStamp } from '@/utils/format';

import { NotFound } from '../page';
import { Fact, Facts, NoteBox } from '../tile';
import { ItemList } from './list';
import { AdminScreen, Dock, dots, ListOrDetail, ListSkeleton, PaneHead, useSelection, type PaneProps } from './panes';
import { kindName } from './thing';

const m = (key: string, options?: Record<string, unknown>) => t(`manage.mails.${key}`, options);
type Mail = FunctionReturnType<typeof api.mails.list>['rows'][number];

export function useMails() {
  const now = queryClock(useNow());
  return { now, mails: useKept(useQuery(api.mails.list, { now })) };
}

const mailPath = (id: string) => `/manage/admin/mails?id=${encodeURIComponent(id)}`;

/** /manage/admin/mails (+ `?id=`): what did not arrive first, then every mail, newest first. */
export function AdminMails() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ListOrDetail selected={id} path={mailPath} section="mails" kind="mail" title={kindName('mail')} pane={MailPane} list={<Mails initial={id} />} />;
}

// What arrived is quiet: only trouble nobody has looked at has a colour.
const MailIcon = ({ mail, small }: { mail: Mail; small?: boolean }) => <ThumbIcon icon={isTrouble(mail.state) ? 'warning' : mail.state === 'delivered' ? 'check' : 'mail'} light={mail.open ? 'act' : undefined} small={small} />;
const mailBadge = (mail: Mail): BadgeSpec | null => (mail.state === 'delivered' || mail.state === 'sent' || mail.state === 'queued' ? null : { label: m(`state.${mail.state}`), tone: mail.open ? 'alert' : 'muted' });

function Mails({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, mailPath);
  const { now, mails } = useMails();
  const run = useRowAction();
  const look = useMutation(api.mails.done);
  const waiting = mails?.rows.filter((x) => x.open).length ?? 0;
  return (
    <AdminScreen title={m('title')} section="mails" thing={selected ? { kind: 'mail', id: selected } : undefined} detail={selected ? <MailPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!mails ? (
        <ListSkeleton />
      ) : (
        <ItemList
          filters={[{ tag: 'lost', label: m('filter.lost') }, { tag: 'way', label: m('filter.way') }, { tag: 'there', label: m('filter.there') }]}
          tools={waiting > 1 ? <Button variant="tonal" icon="check" label={m('allDone')} onPress={() => void run(() => look({}), m('allDoneToast'))} /> : undefined}
          top={
            <>
              {mails.silent ? <NoteBox light="act" text={m('silent')} body={m('silentBody')} /> : null}
              <LaunchNote />
            </>
          }
          selected={selected}
          footer={m('hint')}
          empty={<Message icon="calm-blob" title={m('empty')} body={m('emptyBody')} />}
          items={mails.rows.map((x) => ({
            key: x._id,
            lead: (small) => <MailIcon mail={x} small={small} />,
            title: x.to,
            line: dots(m(`kind.${x.kind}`), !mailBadge(x) && m(`state.${x.state}`)),
            when: formatAgo(x._creationTime, now),
            at: x._creationTime,
            badge: mailBadge(x),
            tags: [isTrouble(x.state) ? 'lost' : x.state === 'delivered' ? 'there' : 'way'],
            onPress: () => open(x._id),
          }))}
        />
      )}
    </AdminScreen>
  );
}

/**
 * The one mail the waitlist was promised (convex/waitlist.ts `launch`), while anybody waits for it. Released only from a
 * build that knows both store links: the mail names both, and its button leads to /get, which needs them too.
 */
function LaunchNote() {
  const list = useKept(useQuery(api.waitlist.standing));
  const launch = useMutation(api.waitlist.launch);
  const run = useRowAction();
  if (!list?.waiting) return null;
  const count = list.waiting;
  if (list.released) return <NoteBox icon="mail" text={m('launch.going', { count })} body={m('launch.goingBody')} />;
  if (!storeUrls.ios || !storeUrls.android) return <NoteBox icon="mail" text={m('launch.waiting', { count })} body={m('launch.notYet')} />;
  const ask = () => confirm({ title: m('launch.ask', { count }), body: m('launch.askBody'), action: m('launch.action'), destructive: false, onConfirm: () => void run(() => launch({}), m('launch.toast')) });
  return <NoteBox light="wait" text={m('launch.waiting', { count })} body={m('launch.ready')} fixes={[{ key: 'launch', icon: 'mail', label: m('launch.label'), action: m('launch.action'), onPress: ask }]} />;
}

/** One mail: what became of it, why, and what to do about it. */
export function MailPane({ id, done }: PaneProps) {
  const run = useRowAction();
  const look = useMutation(api.mails.done);
  const again = useAction(api.mails.again);
  const free = useAction(api.mails.free);
  const [busy, setBusy] = useState(false);
  const mail = useKept(useQuery(api.mails.one, { id }), id);
  if (mail === undefined) return <ListSkeleton rows={3} />;
  if (!mail) return <NotFound back={m('title')} onBack={() => done(true)} />;
  const lost = isTrouble(mail.state);
  // Both ask the sender first, which takes a moment.
  const mend = (work: () => Promise<unknown>, toast: string) => {
    setBusy(true);
    void run(work, toast).finally(() => setBusy(false));
  };
  const did = () => void run(() => look({ id: mail._id }), m('doneToast'));
  const main = mail.again ? (
    <Button icon="refresh" label={m(mail.state === 'suppressed' ? 'againFree' : 'again')} busy={busy} onPress={() => mend(() => again({ id: mail._id }), m('againToast'))} />
  ) : mail.free ? (
    <Button icon="check" label={m('free')} busy={busy} onPress={() => mend(() => free({ id: mail._id }), m('freeToast'))} />
  ) : null;
  const why = mail.state === 'bounced' && mail.soft ? 'soft' : mail.state;
  return (
    <>
      <PaneHead leading={<MailIcon mail={mail} />} title={m(`kind.${mail.kind}`)} line={mail.to} note={{ text: m(`state.${mail.state}`), body: m(`why.${why}`), light: lost ? (mail.open ? 'act' : undefined) : mail.state === 'delivered' ? 'ok' : undefined }} />
      <Facts>
        <Fact label={m('sentAt')} value={formatStamp(mail._creationTime)} />
        <Fact label={m('stateAt')} value={formatStamp(mail.stateAt)} />
        {mail.fixed ? <Fact label={m('done')} value={m(`fixed.${mail.fixed}`)} /> : null}
        {mail.reason ? <Fact label={m('reason')} value={mail.reason} wide /> : null}
      </Facts>
      {main ? (
        <Dock main={main}>{mail.open ? <Button variant="tonal" label={m('done')} onPress={did} /> : null}</Dock>
      ) : mail.open ? (
        <Dock main={<Button icon="check" label={m('done')} onPress={did} />} />
      ) : null}
    </>
  );
}
