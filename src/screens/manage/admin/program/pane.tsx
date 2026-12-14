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
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { RankSection } from '../../content/rank';
import { EventTile } from '../../facts/event';
import { Actions, NotFound, PageSkeleton } from '../../page';
import { DiscardSheet, ReasonSheet, useRowAction } from '../actions';
import { AdminScreen, DetailTitle, dots, type PaneProps } from '../panes';
import { TipSection } from '../tip';

type Extra = NonNullable<FunctionReturnType<typeof api.program.event>>;

const p = (key: string, options?: Record<string, unknown>) => t(`manage.program.${key}`, options);
const reasons = (keys: readonly string[]) => keys.map((k) => t(`manage.admin.reasons.${k}`));
const RETURN_REASONS = reasons(['wrongInfo', 'unclear', 'badPicture', 'duplicate', 'notAllowed']);
const HIDE_REASONS = reasons(['wrongInfo', 'outdated', 'duplicate', 'notAllowed']);
const grow = { flexGrow: 1 } as const;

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
      <Actions>
        {waiting ? <Button variant="tonal" icon="check" label={t('manage.admin.approve')} style={grow} disabled={dirty} onPress={approve} /> : null}
        {/* What a source found is discarded, not returned: nobody sent it (docs/tech/FINDS.md "Discarding a find"). */}
        {e.found && e.status === 'draft' ? (
          <Button variant="plain" tone="destructive" label={t('manage.admin.finds.discard.action')} style={grow} disabled={dirty} onPress={() => setAsking('discard')} />
        ) : waiting ? (
          <Button variant="plain" tone="destructive" label={t('manage.inbox.return')} style={grow} disabled={dirty} onPress={() => setAsking('return')} />
        ) : null}
        {e.status === 'published' && !waiting && organizerId ? <Button variant="plain" tone="destructive" icon="cancelled" label={t('manage.content.cancelEvent')} style={grow} disabled={dirty} onPress={() => setAsking('cancel')} /> : null}
        {e.status === 'cancelled' && organizerId ? <Button variant="tonal" label={t('manage.content.uncancel')} style={grow} disabled={dirty} onPress={uncancel} /> : null}
        {e.status === 'published' || e.status === 'cancelled' ? <Button variant="plain" tone="destructive" icon="eyeOff" label={t('manage.admin.hide')} style={grow} disabled={dirty} onPress={() => setAsking('hide')} /> : null}
      </Actions>
      {dirty ? (
        <Appear>
          <StatusLine text={t('manage.inbox.saveFirst')} />
        </Appear>
      ) : null}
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
      <EventTile eventId={id} kind={e.found && e.review === 'pending' ? p('found') : undefined}>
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
        {e.placeId ? <ListRow icon="place" title={p('place')} onPress={go(`/manage/admin/place/${e.placeId}`)} /> : null}
        {e.organizerId ? <ListRow icon="store" title={t('manage.admin.openVenue')} onPress={go(`/manage/admin/organizer/${e.organizerId}`)} /> : null}
        <ListRow icon="external" title={t('manage.admin.openPage')} onPress={go(`/e/${e._id}`)} />
        {sourceUrl ? <ListRow icon="link" title={t('manage.admin.finds.openSource')} onPress={() => openLink({ url: sourceUrl, platform: 'web' })} /> : null}
        <ListRow icon="history" title={t('manage.admin.history')} onPress={go(`/manage/admin/log?target=${e._id}`)} />
        {/* shortcut: the programme and the series settings have no cells yet; they stay in the venue's form until the tile edits them. */}
        {e.organizerId ? <ListRow icon="edit" title={t('manage.admin.finds.fullForm')} subtitle={p('fullFormHint')} onPress={go(`/manage/${e.organizerId}/event/${e._id}`)} /> : null}
      </Section>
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
