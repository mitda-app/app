// The page of one event (docs/tech/ADMIN.md "Rework v4"): its tile with its facts, then everything an admin does with
// an event. Beside the week on the desk, a pushed page on the phone. The page has no fields: the ranking shows as a row
// and is set on its own page.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { openLink } from '@/components/link-card';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { BinButton } from '../../bin';
import { RankSection } from '../../content/rank';
import { EventTile } from '../../facts/event';
import { DangerButton, NotFound, PageSkeleton } from '../../page';
import { DiscardSheet, ReasonSheet, useRowAction } from '../actions';
import { AdminScreen, DetailTitle, Dock, dots, type Note, type PaneProps } from '../panes';
import { TipSection } from '../tip';

type Extra = NonNullable<FunctionReturnType<typeof api.program.event>>;

const p = (key: string, options?: Record<string, unknown>) => t(`manage.program.${key}`, options);
const reasons = (keys: readonly string[]) => keys.map((k) => t(`manage.admin.reasons.${k}`));
const RETURN_REASONS = reasons(['wrongInfo', 'unclear', 'badPicture', 'duplicate', 'notAllowed']);
const HIDE_REASONS = reasons(['wrongInfo', 'outdated', 'duplicate', 'notAllowed']);

/** The decisions under the tile's cells. `dirty`: an editor holds unsaved changes, so nothing is decided yet (contract rule 6). */
function Decisions({ e, dirty, missing, done }: { e: Extra; dirty: boolean; missing: string[]; done: PaneProps['done'] }) {
  const run = useRowAction();
  const reviewItem = useMutation(api.admin.reviewItem);
  const hide = useMutation(api.admin.hide);
  const setEventStatus = useMutation(api.manage.setEventStatus);
  const [asking, setAsking] = useState<'return' | 'discard' | 'hide' | 'cancel'>();
  const close = () => setAsking(undefined);
  const waiting = e.review === 'pending';
  const organizerId = e.organizerId;

  const approve = () => {
    const go = () => run(() => reviewItem({ kind: 'event', id: e._id, approve: true }), t('manage.admin.approved'));
    // Approving with gaps asks first and names them (contract rule 9).
    if (missing.length) confirm({ title: p('approveGapsTitle'), body: p('approveGaps', { list: missing.join(', ') }), action: p('approveAnyway'), destructive: false, onConfirm: go });
    else go();
  };
  const uncancel = () =>
    organizerId &&
    confirm({
      title: t('manage.content.uncancelConfirm'),
      action: t('manage.content.uncancel'),
      destructive: false,
      onConfirm: () => run(() => setEventStatus({ organizerId, eventId: e._id, status: 'published' }), t('manage.content.uncancelled')),
    });

  return (
    <>
      {waiting || (e.status === 'cancelled' && organizerId) ? (
        <Dock
          state={dirty ? t('manage.inbox.saveFirst') : undefined}
          main={
            waiting ? <Button variant={missing.length ? 'tonal' : 'filled'} icon={missing.length ? undefined : 'check'} label={missing.length ? p('approveAnyway') : t('manage.admin.approve')} disabled={dirty} onPress={approve} /> : <Button variant="tonal" label={t('manage.content.uncancel')} disabled={dirty} onPress={uncancel} />
          }>
          {/* What a source found is discarded, not returned: nobody sent it (docs/tech/FINDS.md "Discarding a find"). */}
          {waiting ? <Button variant="tonal" label={t(e.found && e.status === 'draft' ? 'manage.admin.finds.discard.action' : 'manage.inbox.return')} disabled={dirty} onPress={() => setAsking(e.found && e.status === 'draft' ? 'discard' : 'return')} /> : null}
        </Dock>
      ) : null}
      {dirty ? null : (
        <>
          {e.found && e.status === 'draft' && !waiting ? <DangerButton label={t('manage.admin.finds.discard.action')} onPress={() => setAsking('discard')} /> : null}
          {e.status === 'published' && !waiting && organizerId ? <DangerButton icon="cancelled" label={t('manage.content.cancelEvent')} onPress={() => setAsking('cancel')} /> : null}
          {e.status === 'published' || e.status === 'cancelled' ? <DangerButton icon="eyeOff" label={t('manage.admin.hide')} onPress={() => setAsking('hide')} /> : null}
        </>
      )}
      {asking === 'discard' ? <DiscardSheet eventId={e._id} onClose={close} onDone={() => done(true)} /> : null}
      {asking === 'return' ? (
        <ReasonSheet
          title={t('manage.inbox.returnTitle')}
          presets={RETURN_REASONS}
          action={t('manage.inbox.return')}
          onClose={close}
          onSubmit={(reason) => {
            close();
            run(() => reviewItem({ kind: 'event', id: e._id, approve: false, reason }), t('manage.inbox.returned'));
          }}
        />
      ) : null}
      {asking === 'hide' ? (
        <ReasonSheet
          title={t('manage.admin.hideTitle', { name: e.title })}
          presets={HIDE_REASONS}
          action={t('manage.admin.hide')}
          onClose={close}
          onSubmit={(reason) => {
            close();
            run(() => hide({ kind: 'event', id: e._id, reason }), t('manage.admin.hiddenDone'));
          }}
        />
      ) : null}
      {asking === 'cancel' && organizerId ? (
        <ReasonSheet
          title={p('cancelTitle', { name: e.title })}
          presets={[]}
          action={t('manage.content.cancelEvent')}
          hint={p('cancelHint')}
          onClose={close}
          onSubmit={(reason) => {
            close();
            run(() => setEventStatus({ organizerId, eventId: e._id, status: 'cancelled', reason }), t('manage.content.cancelledDone'));
          }}
        />
      ) : null}
    </>
  );
}

/** What is going on with it; a live one needs no word, and one that waits says so over its name, then what it lacks. */
const noteOf = (e: Extra): Note | null =>
  e.review === 'pending' ? null : e.review === 'rejected' ? { text: t('manage.shell.rejected') } : e.status === 'published' ? null : { text: t(`manage.admin.status.${e.status}`) };

/** The ages an event suits best, in words; nothing when none are set. */
const fitAge = (from: number | null, to: number | null) =>
  from !== null && to !== null ? p('fitRange', { from, to }) : from !== null ? p('fitFrom', { age: from }) : to !== null ? p('fitTo', { age: to }) : undefined;

/** One event: the tile, the decisions in it, the ranking as it is set, then the quiet ways on. */
export function EventPane({ id, done }: PaneProps) {
  const router = useRouter();
  const e = useQuery(api.program.event, { eventId: id });
  if (e === undefined) return <PageSkeleton />;
  if (e === null) return <NotFound back={p('title')} onBack={() => done(true)} />;
  const go = (path: string) => () => router.push(path as Href);
  const sourceUrl = e.sourceUrl;
  return (
    <>
      <EventTile eventId={id} kind={e.review === 'pending' ? dots(e.found && p('found'), t('manage.thing.deal.waits')) || undefined : undefined} note={noteOf(e)}>
        {({ dirty, missing }) => <Decisions e={e} dirty={dirty} missing={missing} done={done} />}
      </EventTile>
      {/* What is set, as a row: its fields (a choice, two ages, the label) are a page of their own. */}
      <Section title={t('manage.admin.tier.title')}>
        <ListRow
          icon="chart"
          title={t(`manage.admin.tier.${e.tier ?? 'place'}`)}
          subtitle={dots(fitAge(e.fitAgeMin, e.fitAgeMax), `${t('manage.admin.hype.title')}: ${t(`manage.admin.hype.${e.hypeOverride ?? 'auto'}`)}`)}
          accessory="edit"
          onPress={go(`/manage/admin/event-rank/${e._id}`)}
        />
      </Section>
      <TipSection kind="event" id={e._id} />
      <Section title={p('links')}>
        <ListRow icon="external" title={t('manage.admin.openPage')} onPress={go(`/e/${e._id}`)} />
        {sourceUrl ? <ListRow icon="link" title={t('manage.admin.finds.openSource')} onPress={() => openLink({ url: sourceUrl, platform: 'web' })} /> : null}
        {/* shortcut: the programme and the series settings have no cells yet; they stay in the venue's form until the tile edits them. */}
        {e.organizerId ? <ListRow icon="edit" title={t('manage.admin.finds.fullForm')} subtitle={p('fullFormHint')} onPress={go(`/manage/${e.organizerId}/event/${e._id}`)} /> : null}
      </Section>
      <BinButton kind="event" id={e._id} title={e.title} onDone={() => done(true)} />
    </>
  );
}

/** /manage/admin/event-rank/<id>: an event's tier, the ages it suits and its forced label, with their one save. */
export function AdminEventRank({ id }: { id: string }) {
  const router = useRouter();
  const e = useQuery(api.program.event, { eventId: id });
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/manage/admin/event/${id}` as Href));
  return (
    <AdminScreen title={t('manage.admin.tier.title')} section="program">
      {e === undefined ? (
        <PageSkeleton />
      ) : e ? (
        <>
          <DetailTitle>{e.title}</DetailTitle>
          {/* Mounted once loaded: its fields start from the stored values. */}
          <RankSection key={e._id} event={e} />
        </>
      ) : (
        <NotFound back={p('title')} onBack={back} />
      )}
    </AdminScreen>
  );
}
