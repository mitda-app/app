import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { LANES, type Lane } from '@convex/lib/inbox';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { ListRow, Section } from '@/components/form';
import { Appear, Pop, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { weekdayName } from '@/utils/format';

import { InfoCard } from '../page';
import { useRowAction } from './actions';
import { InboxCard, type CardKeys } from './inbox/cards';
import { useDecisions, type Entry, type Inbox } from './inbox/decide';
import { keyAction, nextKey, step, typing } from './inbox/logic';
import { heldByOther, InboxRow } from './inbox/row';
import { AdminScreen, ListSkeleton, StaggerRow, useWide } from './panes';

type Digest = NonNullable<ReturnType<typeof useDigest>>;
const useDigest = (now: number) => useQuery(api.digest.today, { now });

const STUCK_AFTER = 2; // days; the digest's own line says the same (convex/lib/digest.ts)
const web = process.env.EXPO_OS === 'web';

/** Whose entry it is, for the `venue` filter: the venue it belongs to (a conversation's too). */
const venueOf = (e: Entry) => e.venue?.id ?? (e.kind === 'thread' ? e.card.organizerId : null);

/** The digest's numbers as one line (docs/tech/ADMIN.md "Digest"): what waits, who is stuck, which day is thin. The last two lead on. */
function StatusLine({ waiting, digest }: { waiting: number; digest: Digest }) {
  const router = useRouter();
  const stuck = digest.stuck.find((s) => s.days > STUCK_AFTER);
  const days = [...new Map(digest.thin.map((d) => [d.date, d])).values()];
  const thin =
    days.length === 1
      ? t('manage.inbox.thinOne', { day: weekdayName(((new Date(days[0].from).getDay() + 6) % 7) + 1, 'long') })
      : days.length > 1 && t('manage.inbox.thinMany', { count: days.length });
  const text = t('manage.inbox.waiting', { count: waiting });
  const link = (label: string, path: string) => (
    <>
      {' · '}
      <ThemedText tone="accent" accessibilityRole="link" onPress={() => router.push(path as Href)}>
        {label}
      </ThemedText>
    </>
  );
  return (
    // Follows live data (a decision, a venue moving on): it crossfades.
    <Swap id={[text, stuck?.organizerId, thin].join('|')}>
      <ThemedText tone="secondaryLabel">
        {text}
        {stuck ? link(t('manage.inbox.stuck', { name: stuck.name, count: stuck.days }), `/manage/admin/organizer/${stuck.organizerId}`) : null}
        {thin ? link(thin, '/manage/admin/numbers') : null}
      </ThemedText>
    </Swap>
  );
}

/** `?` on wide web: every shortcut. */
function KeyHelp() {
  return (
    <Appear>
      <Section title={t('manage.inbox.keys.title')}>
        {(['next', 'approve', 'return', 'edit', 'seen', 'help'] as const).map((k) => (
          <ListRow key={k} title={t(`manage.inbox.keys.${k}`)} />
        ))}
      </Section>
    </Appear>
  );
}

/** "Alles erledigt": the brand moment; it pops when the last entry goes while the page is open. */
function AllDone({ play }: { play: boolean }) {
  return (
    <Pop play={play}>
      <StoryCard crew={['smiling', 'cheering', 'calm']} eyebrow={t('manage.inbox.clearEyebrow')} title={t('manage.inbox.clearTitle')} body={t('manage.inbox.clearBody')} />
    </Pop>
  );
}

/**
 * /manage/admin: the inbox (docs/tech/ADMIN.md "Inbox"). One stream, most urgent first, filtered by lane and (`venue`)
 * by venue. Phone: a row opens its card in place, under it, and a decision opens the next one where the thumb is (no
 * page to push and pop 50 times a day; what comes next stays in sight). Wide web: list left, card right, J/K/A/R/E/S.
 */
export function AdminInbox({ venue }: { venue?: string }) {
  const router = useRouter();
  const wide = useWide();
  const run = useRowAction();
  const decisions = useDecisions();
  // Fixed per mount so the subscriptions aren't recreated; `clock` only moves the words ("wartet seit …") and claims.
  const [now] = useState(Date.now);
  const clock = useNow();
  const inbox = useQuery(api.inbox.list, { now });
  const digest = useDigest(now);
  const [lane, setLane] = useState<Lane | 'all'>('all');
  const [picked, setPicked] = useState<string>();
  const [help, setHelp] = useState(false);
  const [joined, setJoined] = useState<{ organizerId: string; name: string }>();
  // The inbox was seen with something in it: clearing it is the moment worth a pop, an already empty one is not.
  const [hadWork, setHadWork] = useState(false);
  if (inbox && !inbox.clear && !hadWork) setHadWork(true);
  const keys = useRef<CardKeys | null>(null);
  const onKeys = useCallback((k: CardKeys | null) => {
    keys.current = k;
  }, []);

  const all: Inbox['entries'] = inbox?.entries ?? [];
  const visible = all.filter((e) => (lane === 'all' || e.lane === lane) && (!venue || venueOf(e) === venue));
  // Entries another admin has open are skipped when moving on; the open one always counts.
  const free = visible.filter((e) => !heldByOther(e, clock) || e.key === picked).map((e) => e.key);
  const brandMoment = !!inbox?.clear && lane === 'all' && !venue;
  const selected = visible.some((e) => e.key === picked) ? picked : wide && !brandMoment ? free[0] : undefined;
  const open = visible.find((e) => e.key === selected);
  const decided = (key: string) => () => setPicked(nextKey(free, key));

  // Wide web: J/K move, A/R/E/S act on the open card, ? lists them. Never while a text field has focus.
  useEffect(() => {
    if (!wide || !web) return;
    const onKey = (ev: KeyboardEvent) => {
      if (typing(ev.target as HTMLElement | null)) return;
      const action = keyAction(ev);
      if (!action) return;
      if (action === 'help') setHelp((h) => !h);
      else if (action === 'next' || action === 'prev') setPicked(step(free, selected, action === 'next' ? 1 : -1));
      else if (keys.current?.[action]) keys.current[action]();
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wide, free, selected]);

  // How many items of each venue wait in review: "Alle von … freigeben" on the card from 2.
  const bulkOf = (e: Entry) => (e.venue ? all.filter((x) => x.lane === 'review' && x.venue?.id === e.venue!.id && (x.kind === 'event' || x.kind === 'deal' || x.kind === 'series')).length : 0);

  /** Phone: swipe right on a review or look row is its main button. */
  const swipe = (e: Entry) => {
    if (wide) return undefined;
    const go = (mutate: () => Promise<unknown>, done: string) => () => {
      if (e.key === selected) decided(e.key)();
      run(mutate, done);
    };
    if (e.lane === 'look' && (e.kind === 'event' || e.kind === 'deal' || e.kind === 'series')) return go(() => decisions.seen({ kind: e.kind, id: e.id }), t('manage.inbox.seenDone'));
    if (e.lane !== 'review') return undefined;
    if (e.kind === 'awareness') return go(() => decisions.awareness({ kind: e.card.kind, id: e.card._id, approve: true }), t('manage.admin.approved'));
    if (e.kind === 'event' || e.kind === 'deal' || e.kind === 'series' || e.kind === 'placeChange') return go(() => decisions.reviewItem({ kind: e.kind, id: e.id, approve: true }), t('manage.admin.approved'));
    return undefined;
  };

  const card = (e: Entry) => (
    <InboxCard
      key={e.key}
      entry={e}
      clock={clock}
      bulk={bulkOf(e)}
      wide={wide}
      onDecided={decided(e.key)}
      onJoined={setJoined}
      onKeys={onKeys}
    />
  );
  const row = (e: Entry, i: number) => (
    // Arrive only with the list: on the phone an open card splits it, and rows that move into another group stay still.
    <StaggerRow key={e.key} index={!wide && open ? Infinity : i}>
      <InboxRow
        entry={e}
        clock={clock}
        selected={wide ? e.key === selected : undefined}
        onPress={() => setPicked(wide || e.key !== selected ? e.key : undefined)}
        onSwipe={swipe(e)}
      />
    </StaggerRow>
  );

  // Phone: the open card sits under its row, between the rows before and after it.
  const rows = (list: Entry[]): ReactNode => {
    if (wide || !open) return list.length > 0 ? <Section>{list.map(row)}</Section> : null;
    const i = list.indexOf(open);
    const before = list.slice(0, i);
    const after = list.slice(i + 1);
    return (
      <>
        {before.length > 0 ? <Section>{before.map(row)}</Section> : null}
        <Section>{row(open, i)}</Section>
        <Appear key={open.key}>{card(open)}</Appear>
        {after.length > 0 ? <Section>{after.map((e, j) => row(e, i + 1 + j))}</Section> : null}
      </>
    );
  };

  const venueName = all.find((e) => venueOf(e) === venue)?.venue?.name ?? t('manage.inbox.someVenue');
  const lanes = inbox ? LANES.filter((l) => inbox.counts[l] > 0 || l === lane) : [];
  const waiting = inbox ? LANES.reduce((sum, l) => sum + (l === 'look' ? 0 : inbox.counts[l]), 0) : 0;

  let body: ReactNode;
  if (!inbox || !digest) body = <ListSkeleton rows={6} />;
  else if (brandMoment)
    body = (
      <>
        {/* Wide: the moment fills the card pane. */}
        {wide ? null : <AllDone play={hadWork} />}
        {visible.length > 0 ? (
          <Appear style={{ gap: space.md }}>
            <View style={{ gap: space.xxs }}>
              <SectionHeader title={t('manage.inbox.leftToLook')} />
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t('manage.inbox.leftToLookHint')}
              </ThemedText>
            </View>
            {rows(visible)}
          </Appear>
        ) : null}
      </>
    );
  else if (visible.length === 0) body = <Message icon="inbox" title={t('manage.inbox.laneEmpty')} body={t('manage.inbox.laneEmptyBody')} />;
  else body = rows(visible);

  return (
    <AdminScreen
      title={t('manage.inbox.title')}
      section="inbox"
      hero
      detail={wide ? (open ? card(open) : brandMoment ? <AllDone play={hadWork} /> : null) : undefined}>
      {inbox && digest ? <StatusLine waiting={waiting} digest={digest} /> : null}
      {inbox && digest ? (
        // With the status line, so neither pushes the other down when it arrives.
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {venue ? <Chip label={t('manage.inbox.venueChip', { name: venueName })} selected onPress={() => router.setParams({ venue: undefined })} /> : null}
          <Chip label={t('manage.inbox.all')} selected={lane === 'all'} onPress={() => setLane('all')} />
          {lanes.map((l) => (
            <Appear key={l}>
              <Chip label={`${t(`manage.inbox.lane.${l}`)} ${inbox.counts[l]}`} selected={lane === l} onPress={() => setLane(lane === l ? 'all' : l)} />
            </Appear>
          ))}
        </View>
      ) : null}
      {joined ? (
        <Appear>
          <InfoCard icon="store" title={t('manage.inbox.joinedLine', { name: joined.name })} action={{ label: t('manage.inbox.toVenue'), onPress: () => router.push(`/manage/admin/organizer/${joined.organizerId}` as Href) }} />
        </Appear>
      ) : null}
      {help && wide ? <KeyHelp /> : null}
      <Swap id={!inbox || !digest ? 'loading' : brandMoment ? 'done' : visible.length === 0 ? 'empty' : 'rows'}>{body}</Swap>
      {wide && !help ? <Button variant="plain" icon="help" label={t('manage.inbox.keys.title')} style={{ alignSelf: 'flex-start' }} onPress={() => setHelp(true)} /> : null}
    </AdminScreen>
  );
}
