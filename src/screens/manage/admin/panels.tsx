// The panels of things that have no page of their own (docs/tech/ADMIN.md "Rework v6"): a link, a deal, a series, an
// entry of the history. Head, facts, what an admin does with it; the relations and the history come from the frame.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { reviewBadge, Section, SwitchRow, ThumbIcon } from '@/components/form';
import { openLink, sourceText } from '@/components/link-card';
import { Thumb } from '@/components/thumb';
import { useCity } from '@/hooks/use-city';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { linkTitle } from '../links';
import { BinButton, useBinned } from '../bin';
import { DangerButton, NotFound } from '../page';
import { ReasonSheet } from './actions';
import { DealFacts, seriesCells } from './inbox/cards';
import { Cells } from './inbox/kit';
import { Dock, ListSkeleton, PaneHead, type PaneProps } from './panes';

const x = (key: string) => t(`manage.thing.${key}`);
const hideReasons = () => (['wrongInfo', 'outdated', 'duplicate', 'notAllowed'] as const).map((k) => t(`manage.admin.reasons.${k}`));

/** A link: where it is from, whether it is in Discover and shows its picture. */
export function LinkPane({ id, done }: PaneProps) {
  const { slug } = useCity();
  const act = useRowAction();
  const update = useMutation(api.links.update);
  const remove = useMutation(api.links.remove);
  const binned = useBinned();
  const links = useQuery(api.links.adminList, { citySlug: slug });
  const link = links?.find((l) => l._id === id);
  if (!links) return <ListSkeleton rows={3} />;
  if (!link) return <NotFound back={t('links.edit.admin')} onBack={() => done(true)} />;
  const saved = t('manage.shell.saved');
  return (
    <>
      <PaneHead
        leading={link.image ? <Thumb image={link.image} kind="place" seed={link._id} /> : <ThumbIcon icon="link" />}
        title={linkTitle(link)}
        line={link.pending ? t('links.edit.reading') : sourceText(link)}
        badge={link.inFeed ? { label: t('manage.shell.links.inFeed'), tone: 'live' } : null}
      />
      <Section>
        <SwitchRow icon="eye" label={t('links.edit.inFeed')} value={link.inFeed} onValueChange={(inFeed) => void act(() => update({ id: link._id, inFeed }), saved)} />
        {/* Only a link that has a picture can hide it. */}
        {link.image || link.imageHidden ? <SwitchRow icon="image" label={t('links.edit.showImage')} value={!link.imageHidden} onValueChange={(on) => void act(() => update({ id: link._id, imageHidden: !on }), saved)} /> : null}
      </Section>
      <DangerButton
        label={t('common.remove')}
        onPress={() => confirm({ title: t('links.edit.removeAsk'), body: t('bin.body'), action: t('common.remove'), onConfirm: () => void act(() => remove({ id: link._id }), (r) => void binned(r)).then((ok) => ok && done(true)) })}
      />
      <Dock main={<Button variant="tonal" icon="external" label={t('links.open', { platform: t(`links.platform.${link.platform}`) })} onPress={() => openLink(link)} />} />
    </>
  );
}

/** Freigeben while it waits, its form, and hiding it with a reason: a deal and a series alike. */
function Doing({ kind, id, title, organizerId, waits, done }: { kind: 'deal' | 'series'; id: string; title: string; organizerId?: string | null; waits: boolean; done: PaneProps['done'] }) {
  const router = useRouter();
  const run = useRowAction();
  const review = useMutation(api.admin.reviewItem);
  const hide = useMutation(api.admin.hide);
  const [asking, setAsking] = useState(false);
  // shortcut: a deal and a series have no patch API, so they are changed in the venue's form; give them cells when `convex/facts.ts` covers them.
  const edit = organizerId ? <Button key="edit" variant={waits ? 'tonal' : 'filled'} icon="edit" label={t('manage.inbox.edit')} onPress={() => router.push(`/manage/${organizerId}/${kind}/${id}` as Href)} /> : null;
  return (
    <>
      <DangerButton icon="eyeOff" label={t('manage.admin.hide')} onPress={() => setAsking(true)} />
      <BinButton kind={kind} id={id} title={title} onDone={() => done(true)} />
      <Dock main={waits ? <Button icon="check" label={t('manage.admin.approve')} onPress={() => void run(() => review({ kind, id, approve: true }), t('manage.admin.approved'))} /> : edit}>{waits ? edit : null}</Dock>
      {asking ? (
        <ReasonSheet
          title={t('manage.admin.hideTitle', { name: title })}
          presets={hideReasons()}
          action={t('manage.admin.hide')}
          hint={[t('manage.admin.reasonHint'), kind === 'series' && t('bin.tells.series')].filter(Boolean).join(' ')}
          onClose={() => setAsking(false)}
          onSubmit={(reason) => {
            setAsking(false);
            void run(() => hide({ kind, id, reason }), t('manage.admin.hiddenDone')).then((ok) => ok && done());
          }}
        />
      ) : null}
    </>
  );
}

/** A deal with everything a guest sees of it. */
export function DealPane({ id, done }: PaneProps) {
  const d = useQuery(api.adminContent.deal, { dealId: id });
  const run = useRowAction();
  const setStatus = useMutation(api.manage.setDealStatus);
  if (d === undefined) return <ListSkeleton rows={4} />;
  if (!d) return <NotFound back={t('manage.program.title')} onBack={() => done(true)} />;
  const waits = d.review === 'pending';
  const { organizerId } = d;
  return (
    <>
      <PaneHead leading={<ThumbIcon icon="deal" />} title={d.title} line={d.placeName ?? undefined} badge={reviewBadge(d.review, d.status, true, d.publishAt)} note={waits ? { text: x('deal.waits'), light: 'wait' } : null} />
      {/* A draft and a hidden one go through the venue's gate, by its form. */}
      {organizerId && !waits && (d.status === 'active' || d.status === 'paused') ? (
        <Section>
          <SwitchRow
            icon="power"
            label={x('deal.active')}
            value={d.status === 'active'}
            onValueChange={(on) =>
              void run(
                () => setStatus({ organizerId, dealId: d._id, status: on ? 'active' : 'paused' }),
                (r) => t(`manage.shell.${r.review === 'pending' ? 'dealSubmitted' : r.status === 'active' ? 'dealOn' : 'dealOff'}`, { title: d.title }),
              )
            }
          />
        </Section>
      ) : null}
      <DealFacts d={d} />
      <Doing kind="deal" id={d._id} title={d.title} organizerId={organizerId} waits={waits} done={done} />
    </>
  );
}

/** A series with everything a guest sees of it; its next dates are its relations. */
export function SeriesPane({ id, done }: PaneProps) {
  const s = useQuery(api.adminContent.oneSeries, { seriesId: id });
  if (s === undefined) return <ListSkeleton rows={4} />;
  if (!s) return <NotFound back={t('manage.program.title')} onBack={() => done(true)} />;
  const waits = s.review === 'pending';
  return (
    <>
      <PaneHead
        leading={<ThumbIcon icon="repeat" />}
        title={s.title}
        line={s.placeName ?? undefined}
        badge={reviewBadge(s.review, s.status) ?? (s.status === 'ended' ? { label: t('manage.admin.ended'), tone: 'muted' } : null)}
        note={waits ? { text: x('deal.waits'), light: 'wait' } : null}
      />
      <Cells cells={seriesCells(s)} />
      <Doing kind="series" id={s._id} title={s.title} organizerId={s.organizerId} waits={waits} done={done} />
    </>
  );
}

export type LogEntry = { title: string; who: string; when: string; what?: string; auto?: boolean };
/** One entry of the history: who, when, what changed; what it was about is its relation. */
export function LogPane({ entry, onBack }: { entry: LogEntry | undefined; onBack: () => void }) {
  if (!entry) return <NotFound back={t('manage.admin.nav.log')} onBack={onBack} />;
  return (
    <>
      <PaneHead leading={<ThumbIcon icon={entry.auto ? 'ai' : 'history'} />} title={entry.title} line={entry.when} badge={entry.auto ? { label: x('log.auto'), tone: 'muted' } : null} />
      <Cells
        cells={[
          { label: x('log.who'), value: entry.who },
          { label: x('log.when'), value: entry.when },
          { label: x('log.what'), value: entry.what, wide: true, lines: 12 },
        ]}
      />
    </>
  );
}
