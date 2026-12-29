import { useMutation, useQuery } from 'convex/react';
import { router, Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Swap } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { space, type icons } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { binBody } from '@/screens/manage/bin';
import { useRun } from '@/hooks/use-run';
import { useStaff } from '@/hooks/use-staff';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDate } from '@/utils/format';

import { WhyHere } from './why';

// "Verwalten" (docs/tech/ADMIN.md "In the app"): an admin's or a Place team's actions on an event or a Place, from the
// ··· of its page and from a card's long-press. One sheet with steps: the actions, "Warum hier?", and the "are you
// sure?" of a destructive one, so nothing opens a second sheet over it. Every action is the dashboard's own mutation;
// the backend checks the role again.

const h = (key: string, o?: Record<string, unknown>) => t(`here.${key}`, o);

/** What the sheet is about. `deal` / `series`: the deal on the page and the series the event is a date of, each a section of its own. */
export type HereTarget = {
  kind: 'event' | 'place';
  id: string;
  title: string;
  deal?: { id: string; title: string } | null;
  series?: string | null;
  /** The page of the thing is open behind the sheet: it leaves once the thing is gone for guests. */
  onGone?: () => void;
};

let pending: HereTarget | undefined;

/** Opens the /here sheet, like `confirm()`: one at a time. */
export function openHere(target: HereTarget) {
  pending = target;
  router.push('/here' as Href);
}

type Ask = { title: string; body: string; action: string; destructive: boolean; go: () => Promise<unknown>; done: string; gone?: boolean; undo?: (result: unknown) => (() => void) | undefined };
type Step = { kind: 'main' } | { kind: 'why' } | { kind: 'ask'; ask: Ask };
type Item = NonNullable<ReturnType<typeof useItem>>;

function useItem(kind: 'event' | 'place' | 'deal' | 'series', id: string | null | undefined) {
  const now = queryClock(useNow(MIN), MIN);
  return useQuery(api.why.item, id ? { kind, id, now } : 'skip');
}

export function HereSheet() {
  const close = useGoBack();
  const nav = useRouter();
  const [target] = useState(pending);
  const leave = useEffectEvent(close);
  useEffect(() => {
    if (!target) leave();
    return () => {
      if (pending === target) pending = undefined;
    };
  }, [target]);
  // "Als Gast ansehen" switched on meanwhile, or signed out: nothing to show.
  const staff = useStaff();
  const main = useItem(target?.kind ?? 'event', target?.id);
  const deal = useItem('deal', target?.deal?.id);
  const series = useItem('series', target?.series);
  const [step, setStep] = useState<Step>({ kind: 'main' });
  const toast = useToast();
  const { run, busy, error } = useRun();

  const put = useMutation(api.bin.put);
  const restore = useMutation(api.bin.restore);
  const hide = useMutation(api.admin.hide);
  const setEventStatus = useMutation(api.manage.setEventStatus);
  const setToday = useMutation(api.manage.setToday);
  const setDealStatus = useMutation(api.manage.setDealStatus);

  if (!target) return null;
  const undoFailed = () => toast.show(t('common.error'));
  const back = () => setStep({ kind: 'main' });
  /** Leaves the sheet for another page: the sheet goes first, so back from there leads to the page it was opened on. */
  const go = (href: string) => () => {
    close();
    nav.push(href as Href);
  };

  const confirm = async (ask: Ask) => {
    const ok = await run(ask.go, (result) => {
      const undo = ask.undo?.(result);
      // The toast here, not `run`'s: it carries the undo.
      toast.show(ask.done, undo ? { undo } : undefined);
    });
    if (!ok) return;
    close();
    if (ask.gone) target.onGone?.();
  };

  /** "Löschen" of any kind: into the bin, with the undo in its toast. */
  const binAsk = (kind: 'event' | 'place' | 'deal' | 'series', id: string, title: string, gone: boolean, tells?: 'event' | 'series'): Ask => ({
    title: t('bin.ask', { title }),
    body: kind === 'place' ? t('bin.place.body') : tells ? binBody(tells) : t('bin.body'),
    action: t('bin.delete'),
    destructive: true,
    go: () => put({ kind, id }),
    done: t('bin.done'),
    gone,
    undo: (r) => () => void restore({ binId: (r as { binId: string }).binId }).then(() => toast.show(t('bin.restored'))).catch(undoFailed),
  });
  const hideAsk = (kind: 'event' | 'place' | 'deal' | 'series', id: string, title: string, gone: boolean, tells?: 'event' | 'series'): Ask => ({
    title: h('hideAsk', { title }),
    body: [h('hideBody'), tells && t(`bin.tells.${tells}`)].filter(Boolean).join(' '),
    action: h('hide'),
    destructive: true,
    go: () => hide({ kind, id }),
    done: h('hidden'),
    gone,
  });
  const ask = (a: Ask) => () => setStep({ kind: 'ask', ask: a });

  const row = (key: string, icon: keyof typeof icons, title: string, onPress: () => void, subtitle?: string) => <ListRow key={key} icon={icon} title={title} subtitle={subtitle} onPress={onPress} />;

  function mainRows(it: Item): ReactNode[] {
    const org = it.organizerId;
    const rows: ReactNode[] = [];
    if (target!.kind === 'event') {
      const live = it.status === 'published';
      if (org) rows.push(row('edit', 'edit', h('edit'), go(`/manage/${org}/event/${it.id}`)));
      if (it.admin) rows.push(row('rank', 'chart', h('rank'), go(`/manage/admin/event-rank/${it.id}`)));
      if (it.admin) rows.push(row('why', 'info', h('why'), () => setStep({ kind: 'why' })));
      if (org && live)
        rows.push(
          row(
            'cancel',
            'cancelled',
            h('cancel'),
            ask({ title: h('cancelAsk', { title: it.title }), body: h('cancelBody'), action: h('cancel'), destructive: true, go: () => setEventStatus({ organizerId: org, eventId: it.id, status: 'cancelled' }), done: h('cancelled') }),
          ),
        );
      if (org && it.status === 'cancelled') rows.push(row('uncancel', 'undo', h('uncancel'), () => void run(() => setEventStatus({ organizerId: org, eventId: it.id, status: 'published' }), h('uncancelled')).then((ok) => ok && close())));
      if (it.admin) rows.push(row('hide', 'eyeOff', h('hide'), ask(hideAsk('event', it.id, it.title, true, live ? 'event' : undefined))));
      rows.push(row('delete', 'trash', t('bin.delete'), ask(binAsk('event', it.id, it.title, true, live ? 'event' : undefined))));
    } else {
      if (org) rows.push(row('edit', 'edit', h('edit'), go(`/manage/${org}/place/${it.id}`)));
      if (org)
        rows.push(
          it.closedToday
            ? row('open', 'time', h('open'), () => void run(() => setToday({ organizerId: org, placeId: it.id, ranges: null }), h('openDone')).then((ok) => ok && close()), h('openHint'))
            : row(
                'closed',
                'time',
                h('closed'),
                ask({
                  title: h('closedAsk', { title: it.title }),
                  body: h('closedBody'),
                  action: h('closed'),
                  destructive: false,
                  go: () => setToday({ organizerId: org, placeId: it.id, ranges: [] }),
                  done: h('closedDone'),
                  undo: (r) => () => void setToday({ organizerId: org, placeId: it.id, ranges: (r as { before: { from: number; to: number }[] | null }).before }).catch(undoFailed),
                }),
                h('closedHint'),
              ),
        );
      if (it.admin) rows.push(row('why', 'info', h('why'), () => setStep({ kind: 'why' })));
      if (it.admin) rows.push(row('hide', 'eyeOff', h('hide'), ask(hideAsk('place', it.id, it.title, true))));
      // A Place goes to the bin by admins only (convex/lib/binKinds): its team can't take it off on its own.
      if (it.admin) rows.push(row('delete', 'trash', t('bin.delete'), ask(binAsk('place', it.id, it.title, true))));
    }
    return rows;
  }

  function seriesRows(it: Item): ReactNode[] {
    return [
      it.organizerId ? row('edit', 'repeat', h('edit'), go(`/manage/${it.organizerId}/series/${it.id}`)) : null,
      it.admin ? row('hide', 'eyeOff', h('hide'), ask(hideAsk('series', it.id, it.title, true, 'series'))) : null,
      row('delete', 'trash', t('bin.delete'), ask(binAsk('series', it.id, it.title, true, 'series'))),
    ].filter(Boolean);
  }

  function dealRows(it: Item): ReactNode[] {
    const org = it.organizerId;
    return [
      org ? row('edit', 'deal', h('edit'), go(`/manage/${org}/deal/${it.id}`)) : null,
      org && it.status === 'active'
        ? row(
            'pause',
            'pause',
            h('pause'),
            ask({
              title: h('pauseAsk', { title: it.title }),
              body: h('pauseBody'),
              action: h('pause'),
              destructive: false,
              go: () => setDealStatus({ organizerId: org, dealId: it.id, status: 'paused' }),
              done: h('paused'),
              undo: () => () => void setDealStatus({ organizerId: org, dealId: it.id, status: 'active' }).catch(undoFailed),
            }),
          )
        : null,
      it.admin ? row('hide', 'eyeOff', h('hide'), ask(hideAsk('deal', it.id, it.title, false))) : null,
      row('delete', 'trash', t('bin.delete'), ask(binAsk('deal', it.id, it.title, false))),
    ].filter(Boolean);
  }

  const loading = main === undefined;
  const it = main ?? null;
  let body: ReactNode;
  let title = target.title;
  let line: string | undefined;
  let actions: ReactNode;
  let onBack: (() => void) | undefined;
  if (step.kind === 'ask') {
    title = step.ask.title;
    line = step.ask.body;
    onBack = back;
    actions = <Button label={step.ask.action} variant={step.ask.destructive ? 'tonal' : 'filled'} tone={step.ask.destructive ? 'destructive' : undefined} busy={busy} onPress={() => void confirm(step.ask)} />;
  } else if (step.kind === 'why' && it) {
    title = h('why');
    line = h('whyBody');
    onBack = back;
    body = <WhyHere kind={target.kind} id={target.id} />;
  } else if (it && staff) {
    line = it.admin ? h('forAdmin') : h('forTeam');
    body = (
      <View style={{ gap: space.lg }}>
        <Section tiles>{mainRows(it)}</Section>
        {series ? <Section title={`${h('series')}: ${series.title}`} tiles>{seriesRows(series)}</Section> : null}
        {deal ? <Section title={`${h('deal')}: ${deal.title}`} tiles>{dealRows(deal)}</Section> : null}
        {it.facts ? <Facts facts={it.facts} /> : null}
        <Section tiles>
          {it.admin ? (
            <ListRow icon="admin" title={h('toAdmin')} onPress={go(`/manage/admin/thing?at=${target.kind}:${encodeURIComponent(it.id)}`)} />
          ) : it.organizerId ? (
            <ListRow icon="store" title={h('toTeam')} onPress={go(`/manage/${it.organizerId}`)} />
          ) : null}
        </Section>
      </View>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: h('manage') }} />
      <Sheet title={title} body={line} onBack={onBack} status={{ text: error, error: !!error }} actions={actions}>
        {/* Steps cross-fade in place; a thing the viewer may not touch (or gone meanwhile) closes the sheet. */}
        <Swap id={loading ? 'loading' : step.kind}>{loading ? <View style={{ minHeight: space.xxxl }} /> : (body ?? null)}</Swap>
      </Sheet>
      {main === null ? <Gone onGone={close} /> : null}
    </>
  );
}

/** Not this viewer's to manage (or gone): the sheet closes by itself. */
function Gone({ onGone }: { onGone: () => void }) {
  const leave = useEffectEvent(onGone);
  useEffect(() => leave(), []);
  return null;
}

function Facts({ facts }: { facts: NonNullable<Item['facts']> }) {
  const source = facts.source ? h(`source.${facts.source}`, { defaultValue: facts.source }) : null;
  const fact = (key: string, label: string, value: string | null) =>
    value ? <ListRow key={key} title={label} subtitle={value} accessory={null} /> : null;
  return (
    <Section title={h('facts.title')}>
      {fact('source', h('facts.source'), source)}
      {fact('trust', h('facts.trust'), facts.trust ? `${h(`trust.${facts.trust}`)}${facts.organizer ? ` · ${facts.organizer}` : ''}` : h('facts.curated'))}
      {fact('checked', h('facts.checked'), facts.verifiedAt ? formatDate(facts.verifiedAt) : null)}
    </Section>
  );
}

