// The cards the KI has a word on (docs/design/mockups/ai-admin.html §2): a found event with what the gate says about it,
// a live event whose category it was not sure of, and the new page it found for a broken source. Head, then titled
// blocks: what it thinks, what it is about. "Doppelt?" is ./finds.tsx.
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { formatDate, formatDateTime, formatDayMonth, formatPrice } from '@/utils/format';
import { errorCode } from '@/utils/manage-error';

import { EventFacts, type EventTileState } from '../../facts/event';
import { factHref } from '../../facts/model';
import { Actions, Block, StubRow } from '../../page';
import { Diff } from '../../tile';
import { dots, PaneHead, Thumb, ThumbIcon } from '../panes';
import { countDone, useSettle, useDecisions, type EntryOf } from './decide';
import { category, Cells, Decide, KeyLine, useKeys, web, type KindProps } from './kit';
import { shortUrl } from './logic';
import { CategoryPick, useSort, Verdict } from './verdict';

const v = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.verdict.${key}`, options);
const c = (key: string) => t(`manage.inbox.cell.${key}`);
const quiet = (text: string) => (
  <ThemedText variant="subhead" tone="secondaryLabel">
    {text}
  </ThemedText>
);

/** The blocks of a card, as far apart as a page's. */
export const Blocks = ({ children }: { children: ReactNode }) => <View style={{ gap: pageContent.gap }}>{children}</View>;

/**
 * A waiting event a source found: the gate's word (when it had one), the category it was not sure of, every fact as a
 * cell, and the caller's decisions. `top`: a cell before the facts (its dates); `note`: one line under them.
 */
export function FoundEvent({ entry, subtitle, top, note, locked, actions }: { entry: EntryOf<'event'>; subtitle?: string; top?: ReactNode; note?: string | false | null; locked: boolean; actions: (state: EventTileState) => ReactNode }) {
  const e = entry.card;
  const [state, setState] = useState<EventTileState>({ card: undefined, dirty: false, missing: [] });
  const gate = 'gate' in e ? e.gate : null;
  const guess = 'guess' in e ? e.guess : null;
  return (
    <Blocks>
      <PaneHead leading={<Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} />} kind={t('manage.inbox.kind.found')} title={e.title} line={subtitle ?? dots(e.placeName, formatDateTime(e.startsAt))} />
      {gate ? (
        <Verdict light={gate.doubt ? 'act' : 'ok'} say={gate.doubt ? t(`manage.inbox.doubt.${gate.doubt}`, { defaultValue: t('manage.inbox.doubt.unclear') }) : v('goAhead')} {...gate} />
      ) : null}
      {guess ? (
        <Appear>
          <Question guess={guess} eventId={e._id} locked={locked} />
        </Appear>
      ) : null}
      {top}
      {/* The gate's word is the verdict; its facts only say what they lack. */}
      <EventFacts eventId={entry.id} onState={setState} title={v('read')} calm={!!gate} />
      {note ? quiet(note) : null}
      {e.sourceUrl ? (
        <Section>
          {/* Which source: the card's origin line. Here: how it was read. */}
          <ListRow icon="external" title={t('manage.admin.finds.openSource')} subtitle={state.card?.reader ? t(`manage.admin.finds.reader.${state.card.reader}`, { defaultValue: state.card.reader }) : undefined} onPress={web(e.sourceUrl)} />
        </Section>
      ) : null}
      {actions(state)}
    </Blocks>
  );
}

/** "Was ist es?" on a card that stays: the block goes once it is answered. */
function Question({ guess, eventId, locked }: { guess: NonNullable<EntryOf<'category'>['card']['guess']>; eventId: string; locked: boolean }) {
  const { picked, choose } = useSort(guess);
  return (
    <Block title={v('whatIsIt')} hint={guess.why || undefined}>
      <CategoryPick guess={guess} eventId={eventId} picked={picked} onPick={choose} locked={locked} />
    </Block>
  );
}

/** A live event whose category the KI was not sure of. One tap is the whole decision, so there is no pinned bar. */
export function CategoryCard({ entry, onDecided, onKeys, wide, locked }: KindProps<'category'>) {
  const router = useRouter();
  const { guess, event: e } = entry.card;
  const { picked, choose } = useSort(guess, () => (countDone(), onDecided()));
  const [first, second] = [category(guess.first), category(guess.second)];
  const other = () => router.push(factHref('event', e._id, 'categories'));
  useKeys(onKeys, locked || picked ? null : { first: () => choose(guess.first), second: () => choose(guess.second), edit: other });
  return (
    <Blocks>
      <PaneHead leading={<Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} />} kind={t('manage.inbox.kind.category')} title={e.title} line={dots(e.placeName, formatDate(e.startsAt), t('manage.inbox.live'))} />
      <Verdict light="ki" say={v('rather', { first, second })} sure="unsure" why={guess.why || null} />
      <Block title={v('whatIsIt')}>
        <CategoryPick guess={guess} eventId={e._id} picked={picked} onPick={choose} locked={locked} />
      </Block>
      <Block title={v('event')}>
          <Cells
            cells={[
              { label: c('starts'), value: formatDateTime(e.startsAt) },
              { label: c('price'), value: formatPrice(e) },
              { label: c('description'), value: e.description, wide: true, lines: 8 },
            ]}
          />
          <Actions>
            <Button variant="plain" label={t('manage.inbox.view')} onPress={() => router.push(`/manage/admin/event/${e._id}` as Href)} />
            {e.sourceUrl ? <Button variant="plain" icon="external" label={t('manage.admin.finds.openSource')} onPress={web(e.sourceUrl)} /> : null}
          </Actions>
      </Block>
      {locked ? null : <KeyLine wide={wide} keys={[['first', first], ['second', second], ['edit', v('otherCategory')]]} />}
    </Blocks>
  );
}

/** "Quelle repariert?" (convex/repair.ts): the new page of a source that broke, with real events from it as the proof. */
export function RepairCard({ entry, onDecided, onBack, onKeys, wide, locked }: KindProps<'repair'>) {
  const settle = useSettle({ entry, onDecided, onBack });
  const { acceptRepair, dismissRepair } = useDecisions();
  const now = useNow();
  const r = entry.card;
  const days = Math.floor((now - r.failingSince) / DAY);
  const decide = (yes: boolean) => () =>
    settle(
      v(yes ? 'repairDone' : 'repairDropped'),
      () =>
        (yes ? acceptRepair : dismissRepair)({ sourceId: r.sourceId }).catch((e) => {
          // It reads again by itself: nothing left to decide, and nothing went wrong.
          if (errorCode(e) !== 'not found') throw e;
        }),
      yes,
    );
  return (
    <Blocks>
      <PaneHead leading={r.image ? <Thumb image={r.image} kind="place" seed={r.sourceId} /> : <ThumbIcon icon="language" />} kind={t('manage.inbox.kind.repair')} title={r.name} line={v('failing', { count: days })} />
      <Block title={v('foundOut')}>
        <Verdict light="ki" say={v('moved')} sure={r.sure} why={r.reason || null} />
        <Section>
          <View style={{ padding: space.lg }}>
            <Diff rows={[{ label: v('link'), from: shortUrl(r.was), to: shortUrl(r.now, r.was) }]} />
          </View>
        </Section>
        <Button variant="plain" icon="external" label={v('openPage')} style={{ alignSelf: 'flex-start' }} onPress={web(r.now)} />
      </Block>
      <Block title={v('readsThere')} accessory={quiet(v('of', { shown: r.samples.length, count: r.count }))}>
        <Section>
          {r.samples.map((s) => (
            <StubRow key={`${s.title}|${s.startsAt}`} time={s.startsAt} day title={s.title} subtitle={dots(formatDayMonth(s.startsAt), s.place, s.price)} />
          ))}
        </Section>
      </Block>
      <Decide locked={locked} onKeys={onKeys} wide={wide} main={{ label: t('manage.admin.finds.apply'), run: decide(true) }} no={{ label: v('dismiss'), run: decide(false) }} />
    </Blocks>
  );
}
