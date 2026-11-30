import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { ListRow, Section } from '@/components/form';
import { Appear, Pop, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { weekdayName } from '@/utils/format';

import { InfoCard } from '../page';
import { useRowAction } from './actions';
import { InboxCard, type CardKeys } from './inbox/cards';
import { findEntries, useDecisions, type Entry } from './inbox/decide';
import { isFound, keyAction, lacks, laneOf, nextKey, step, typing, VIEW_LANES, viewCounts, type ViewLane } from './inbox/logic';
import { heldByOther, InboxRow } from './inbox/row';
import { AdminScreen, ListSkeleton, StaggerRow, useWide } from './panes';
import { QuickEvent } from './quick-event';

type Digest = NonNullable<ReturnType<typeof useDigest>>;
const useDigest = (now: number) => useQuery(api.digest.today, { now });

const STUCK_AFTER = 2; // days; the digest's own line says the same (convex/lib/digest.ts)
// Questions of the sources in the list at once; the rest move up as these are answered (a first OpenStreetMap run asks hundreds).
const ASKS = 50;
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
 * /manage/admin: the inbox (docs/tech/ADMIN.md "Inbox", "Rework v4"). One stream of tiles, most urgent first, filtered
 * by lane (`lane`, in the address) and by venue (`venue`). Phone: a row opens its tile in place, under it, and a
 * decision opens the next one where the thumb is (no page to push and pop 50 times a day; what comes next stays in
 * sight). Wide web: list left, tile right, J/K/A/R/E/S.
 * The Funde lane is composed here: events a source found are `inbox.list`'s own entries, what the sources ask and the
 * places OpenStreetMap brought come from the finds queries (./inbox/decide.ts `findEntries`).
 */
export function AdminInbox({ venue, lane: laneParam }: { venue?: string; lane?: string }) {
  const router = useRouter();
  const wide = useWide();
  const run = useRowAction();
  const decisions = useDecisions();
  const { city } = useCity(); // a new event goes to the admin's current region
  // Fixed per mount so the subscriptions aren't recreated; `clock` only moves the words ("wartet seit …") and claims.
  const [now] = useState(Date.now);
  const clock = useNow();
  const inbox = useQuery(api.inbox.list, { now });
  const queue = useQuery(api.finds.queue, {});
  const places = useQuery(api.finds.foundPlaces, {});
  const digest = useDigest(now);
  // The address leads (a link to `?lane=find`, back and forward); a chip sets both.
  const fromUrl: ViewLane | 'all' = VIEW_LANES.find((l) => l === laneParam) ?? 'all';
  const [lane, setLane] = useState(fromUrl);
  const [urlSeen, setUrlSeen] = useState(fromUrl);
  if (fromUrl !== urlSeen) {
    setUrlSeen(fromUrl);
    setLane(fromUrl);
  }
  const pickLane = (next: ViewLane | 'all') => {
    setLane(next);
    router.setParams({ lane: next === 'all' ? undefined : next });
  };
  const [picked, setPicked] = useState<string>();
  const [help, setHelp] = useState(false);
  const [adding, setAdding] = useState(false);
  const [joined, setJoined] = useState<{ organizerId: string; name: string }>();
  const keys = useRef<CardKeys | null>(null);
  const onKeys = useCallback((k: CardKeys | null) => {
    keys.current = k;
  }, []);

  // One list: the finds take their place by urgency among the server's entries.
  const all = useMemo<Entry[]>(() => (inbox && queue && places ? [...inbox.entries, ...findEntries(queue.slice(0, ASKS), places.places, now)].sort((a, b) => b.urgency - a.urgency) : []), [inbox, queue, places, now]);
  // The page waits for all of it, so nothing arrives above what is already showing.
  const counts = inbox && queue && places && digest ? viewCounts(inbox.counts, inbox.entries.filter(isFound).length, queue.length, places.total) : null;
  // A question of a source blocks "alles erledigt" like any waiting item; a found place is live already and does not (as `look`).
  const clear = !!counts && !!inbox?.clear && queue?.length === 0;
  // The inbox was seen with something in it: clearing it is the moment worth a pop, an already empty one is not.
  const [hadWork, setHadWork] = useState(false);
  if (counts && !clear && !hadWork) setHadWork(true);

  const visible = all.filter((e) => (lane === 'all' || laneOf(e) === lane) && (!venue || venueOf(e) === venue));
  // Entries another admin has open are skipped when moving on; the open one always counts.
  const free = visible.filter((e) => !heldByOther(e, clock) || e.key === picked).map((e) => e.key);
  const brandMoment = clear && lane === 'all' && !venue;
  const selected = visible.some((e) => e.key === picked) ? picked : wide && !brandMoment ? free[0] : undefined;
  const open = visible.find((e) => e.key === selected);
  const decided = (key: string) => () => setPicked(nextKey(free, key));

  // Wide web: J/K move, A/R/E/S act on the open tile, ? lists them. Never while a text field has focus.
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

  // How many items of each venue wait in review: "Alle von … freigeben" on the tile from 2.
  const bulkOf = (e: Entry) => (e.venue ? all.filter((x) => x.lane === 'review' && x.venue?.id === e.venue!.id && (x.kind === 'event' || x.kind === 'deal' || x.kind === 'series')).length : 0);

  /** Phone: swipe right on a row is its tile's main button, where that needs no second look. */
  const swipe = (e: Entry) => {
    if (wide) return undefined;
    const go = (mutate: () => Promise<unknown>, done: string) => () => {
      if (e.key === selected) decided(e.key)();
      run(mutate, done);
    };
    if (e.kind === 'ask') return undefined;
    if (e.kind === 'foundPlace') return go(() => decisions.checkPlace({ findId: e.card.findId }), t('manage.admin.saved'));
    if (e.lane === 'look' && (e.kind === 'event' || e.kind === 'deal' || e.kind === 'series' || e.kind === 'place')) return go(() => decisions.seen({ kind: e.kind, id: e.id }), t('manage.inbox.seenDone'));
    if (e.lane !== 'review') return undefined;
    if (e.kind === 'awareness') return go(() => decisions.awareness({ kind: e.card.kind, id: e.card._id, approve: true }), t('manage.admin.approved'));
    // An event with gaps is approved in its tile, which names them and asks first.
    if (e.kind === 'event' && lacks(e.card).length > 0) return undefined;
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
    // Arrive only with the list: on the phone an open tile splits it, and rows that move into another group stay still.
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

  // Phone: the open tile sits under its row, between the rows before and after it.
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
  const lanes = counts ? VIEW_LANES.filter((l) => counts[l] > 0 || l === lane) : [];
  // What needs a decision: not what is live already (`look`, found places).
  const waiting = counts ? VIEW_LANES.reduce((sum, l) => sum + (l === 'look' ? 0 : counts[l]), 0) - (places?.total ?? 0) : 0;
  const cut = (lane === 'all' || lane === 'find') && !venue && (queue?.length ?? 0) > ASKS;
  // The quick form (`finds.saveEvent`): a new event at any place of the region, live on save.
  const quick =
    adding && city ? (
      <Appear style={{ gap: space.md }}>
        <QuickEvent cityId={city._id} onDone={() => setAdding(false)} />
      </Appear>
    ) : null;

  let body: ReactNode;
  if (!counts || !digest) body = <ListSkeleton rows={6} />;
  else if (brandMoment)
    body = (
      <>
        {/* Wide: the moment fills the tile pane. */}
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
  else
    body = (
      <>
        {rows(visible)}
        {cut ? (
          <Section>
            <ListRow icon="time" title={t('manage.inbox.more')} />
          </Section>
        ) : null}
      </>
    );

  return (
    <AdminScreen
      title={t('manage.inbox.title')}
      section="inbox"
      hero
      accessory={city ? <Button variant="tonal" icon="add" label={t('manage.admin.finds.addEvent')} accessibilityState={{ expanded: adding }} onPress={() => setAdding(!adding)} /> : null}
      // Wide: the quick form takes the pane the open tile has.
      detail={wide ? (quick ?? (open ? card(open) : brandMoment ? <AllDone play={hadWork} /> : null)) : undefined}>
      {counts && digest ? <StatusLine waiting={waiting} digest={digest} /> : null}
      {counts && digest ? (
        // With the status line, so neither pushes the other down when it arrives.
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {venue ? <Chip label={t('manage.inbox.venueChip', { name: venueName })} selected onPress={() => router.setParams({ venue: undefined })} /> : null}
          <Chip label={t('manage.inbox.all')} selected={lane === 'all'} onPress={() => pickLane('all')} />
          {lanes.map((l) => (
            <Appear key={l}>
              <Chip label={`${t(`manage.inbox.lane.${l}`)} ${counts[l]}`} selected={lane === l} onPress={() => pickLane(lane === l ? 'all' : l)} />
            </Appear>
          ))}
        </View>
      ) : null}
      {wide ? null : quick}
      {joined ? (
        <Appear>
          <InfoCard icon="store" title={t('manage.inbox.joinedLine', { name: joined.name })} action={{ label: t('manage.inbox.toVenue'), onPress: () => router.push(`/manage/admin/organizer/${joined.organizerId}` as Href) }} />
        </Appear>
      ) : null}
      {help && wide ? <KeyHelp /> : null}
      <Swap id={!counts || !digest ? 'loading' : brandMoment ? 'done' : visible.length === 0 ? 'empty' : 'rows'}>{body}</Swap>
      {wide && !help ? <Button variant="plain" icon="help" label={t('manage.inbox.keys.title')} style={{ alignSelf: 'flex-start' }} onPress={() => setHelp(true)} /> : null}
    </AdminScreen>
  );
}
