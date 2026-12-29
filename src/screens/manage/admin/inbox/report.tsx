// A report's card in the inbox (docs/tech/ADMIN.md "Inbox"): what was reported and why, and what we do about it.
import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { OUTCOMES, REASON_MAX, type Outcome } from '@convex/lib/report';
import { Button } from '@/components/button';
import { ChoiceChips, Field, Section, ThumbIcon } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';

import { Actions } from '../../page';
import { NoteBox, Tile } from '../../tile';
import { ReasonSheet } from '../actions';
import { useSettle, useDecisions } from './decide';
import { Cells, Decide, Quote, type KindProps } from './kit';

const c = (key: string) => t(`manage.inbox.cell.${key}`);
const reportReason = (r: { reason: string; kind?: string }) => t(`report.${r.kind === 'round' ? 'round' : 'reason'}.${r.reason}`, { defaultValue: r.reason });

/** report: what was reported and why, the reporter's own words, the public page; Erledigt or Erledigt-war-berechtigt (lowers the venue's level). */
export function ReportCard({ entry, onDecided, onBack, onKeys, wide, locked }: KindProps<'report'>) {
  const router = useRouter();
  const run = useRowAction();
  const settle = useSettle({ entry, onDecided, onBack });
  const { resolve } = useDecisions();
  const banUser = useMutation(api.adminContent.banUser);
  const r = entry.card;
  const venue = entry.venue?.name ?? t('manage.inbox.someVenue');
  const [banning, setBanning] = useState<{ userId: Id<'users'>; name: string; preset: string }>();
  // A notice with an address is owed our decision by mail (DSA Art. 16(5)): closing it asks for it first. Every other report stays one tap.
  const [deciding, setDeciding] = useState<{ upheld?: boolean }>();
  const done = (upheld?: boolean, decision?: { outcome: Outcome; reason?: string }) => {
    if (r.email && !decision) return setDeciding({ upheld });
    settle(decision ? t('report.admin.decided') : upheld && r.own ? t('manage.inbox.upheldDone', { venue }) : t('report.admin.doneToast'), () => resolve({ id: r._id, ...(upheld && { upheld }), ...decision }));
  };
  // An invitation: its page while it lasts, its host to ban (an account only), the invitation to call off.
  const g = r.gathering;
  const link = r.round ? (r.round.eventId ? `/e/${r.round.eventId}` : null) : g ? (g.token ? `/g/${g.token}` : null) : r.title ? `/${r.kind === 'event' ? 'e' : 'p'}/${r.targetId}` : null;
  const name: string = r.round?.aboutName ?? t('report.admin.deletedAccount');
  const hostName: string = g?.aboutName ?? t('report.admin.deletedAccount');
  const host = g?.aboutId && !g.aboutBanned ? { userId: g.aboutId, name: hostName } : null;

  return (
    <>
      <Tile
        leading={<ThumbIcon icon="flag" light="act" />}
        title={r.round ? t('report.admin.roundAbout', { name }) : g ? t('report.admin.gathering') : (r.title ?? t('report.admin.gone'))}
        subtitle={formatDate(r._creationTime)}
        kind={t('manage.inbox.kind.report')}>
        <NoteBox light="act" icon="flag" text={reportReason(r)} body={r.reason === 'illegal' && !r.goodFaith ? t('report.admin.goodFaithMissing') : undefined} />
        {r.note ? <Quote text={`„${r.note}“`} by={r.name || undefined} /> : null}
        <Cells
          cells={[
            (r.round || g) && { label: c('about'), value: r.title },
            !!g?.byName && { label: c('by'), value: g.byName },
            r.round && { label: c('by'), value: r.round.byName ?? t('report.admin.deletedAccount') },
            !!r.name && { label: c('name'), value: r.name },
            !!r.email && { label: c('replyTo'), value: r.email, wide: true },
          ]}
        />
        {link ? <Button variant="plain" icon="external" label={t('manage.inbox.openItem')} style={{ alignSelf: 'flex-start' }} onPress={() => router.push(link as Href)} /> : null}
        <Decide
          locked={locked}
          onKeys={onKeys}
          wide={wide}
          main={{ label: t('manage.inbox.resolve'), run: () => done() }}
          no={
            r.organizerId
              ? { label: t('manage.inbox.upheld'), key: false, run: () => (!r.own ? done(true) : confirm({ title: t('manage.inbox.upheldConfirm'), body: t('manage.inbox.upheldBody', { venue }), action: t('manage.inbox.upheld'), onConfirm: () => done(true) })) }
              : undefined
          }>
          {r.round?.roundId || (r.round?.aboutId && !r.round.aboutBanned) ? (
            <Actions>
              {r.round.roundId ? <CloseRound roundId={r.round.roundId} /> : null}
              {r.round.aboutId && !r.round.aboutBanned ? (
                <Button
                  variant="plain"
                  tone="destructive"
                  icon="shield"
                  label={t('report.admin.ban')}
                  onPress={() => setBanning({ userId: r.round!.aboutId!, name, preset: t('report.admin.banPreset', { reason: reportReason(r) }) })}
                />
              ) : null}
            </Actions>
          ) : g?.open || host ? (
            <Actions>
              {g?.open && g.gatheringId ? <CancelGathering id={g.gatheringId} /> : null}
              {host ? (
                <Button
                  variant="plain"
                  tone="destructive"
                  icon="shield"
                  label={t('report.admin.ban')}
                  onPress={() => setBanning({ ...host, preset: t('report.admin.banPresetGathering', { reason: reportReason(r) }) })}
                />
              ) : null}
            </Actions>
          ) : null}
        </Decide>
      </Tile>
      {deciding && r.email ? <DecisionSheet to={r.name ?? r.email} onClose={() => setDeciding(undefined)} onSubmit={(decision) => done(deciding.upheld, decision)} /> : null}
      {banning ? (
        // The ban sheet of /manage/admin/users, with this report as the first reason. Account only (full=false); blocking the devices stays there.
        <ReasonSheet
          title={t('manage.admin.banTitle', { name: banning.name })}
          presets={[banning.preset, t('manage.admin.banReasons.harassment')]}
          action={t('manage.admin.ban')}
          hint={t('manage.admin.banHint')}
          onClose={() => setBanning(undefined)}
          onSubmit={(reason) => {
            setBanning(undefined);
            run(() => banUser({ userId: banning.userId, reason: reason ?? '', full: false }), t('manage.admin.bannedDone'));
          }}
        />
      ) : null}
    </>
  );
}

/** What we tell the reporter of a DSA notice: one of the fixed outcomes, and a short reason if it helps. The words of the mail: convex/lib/report.ts `decisionMail`. */
function DecisionSheet({ to, onClose, onSubmit }: { to: string; onClose: () => void; onSubmit: (decision: { outcome: Outcome; reason?: string }) => void }) {
  const [outcome, setOutcome] = useState<Outcome>();
  const [reason, setReason] = useState('');
  const submit = () => {
    if (!outcome) return;
    onClose();
    onSubmit({ outcome, reason: reason.trim() || undefined });
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={t('report.admin.decideTitle', { to })} actions={<Button icon="send" label={t('report.admin.decideSend')} disabled={!outcome} onPress={submit} />}>
        <Section>
          <ChoiceChips single options={OUTCOMES.map((o) => ({ value: o, label: t(`report.admin.outcome.${o}`) }))} value={outcome ? [outcome] : []} onChange={([o]) => setOutcome(o)} />
          <Field label={t('report.admin.decideReason')} hint={t('report.admin.decideHint')} value={reason} onChangeText={setReason} multiline maxLength={REASON_MAX} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

function CloseRound({ roundId }: { roundId: Id<'rounds'> }) {
  const run = useRowAction();
  const closeRound = useMutation(api.rounds.adminClose);
  return (
    <Button
      variant="plain"
      tone="destructive"
      label={t('report.admin.closeRound')}
      onPress={() =>
        confirm({
          title: t('report.admin.closeRoundConfirm'),
          body: t('report.admin.closeRoundBody'),
          action: t('report.admin.closeRound'),
          onConfirm: () => run(() => closeRound({ roundId }), t('report.admin.roundClosed')),
        })
      }
    />
  );
}

function CancelGathering({ id }: { id: Id<'gatherings'> }) {
  const run = useRowAction();
  const cancel = useMutation(api.gatherings.adminCancel);
  return (
    <Button
      variant="plain"
      tone="destructive"
      label={t('report.admin.cancelGathering')}
      onPress={() =>
        confirm({
          title: t('report.admin.cancelGatheringConfirm'),
          body: t('report.admin.cancelGatheringBody'),
          action: t('report.admin.cancelGathering'),
          onConfirm: () => run(() => cancel({ id }), t('report.admin.gatheringCancelled')),
        })
      }
    />
  );
}
