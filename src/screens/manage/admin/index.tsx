import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { matches } from '@convex/lib/search';
import { MIN } from '@convex/lib/time';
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
import { queryClock } from '@/utils/clock';
import { countText, weekdayName } from '@/utils/format';

import { InfoCard } from '../page';
import { useRowAction } from './actions';
import { InboxCard, type CardKeys } from './inbox/cards';
import { ASKS, heldNow, inView, setJoined, useDecisions, useInbox, useJoined, venueOf, waitingFrom, type Entry, type EntryOf } from './inbox/decide';
import { bulkable, isFound, keyAction, nextKey, step, swipeOf, typing, VIEW_LANES, viewCounts, viewLane, type ViewLane } from './inbox/logic';
import { itemPage } from './inbox/pages';
import { InboxRow, rowLines } from './inbox/row';
import { AdminScreen, Dock, LIST_STEP, ListSkeleton, MoreRow, SearchField, StaggerRow, ThumbIcon, useWide } from './panes';

type Digest = NonNullable<ReturnType<typeof useDigest>>;
const useDigest = (now: number) => useQuery(api.digest.today, { now });

const STUCK_AFTER = 2; // days; the digest's own line says the same (convex/lib/digest.ts)
const web = process.env.EXPO_OS === 'web';

/** A callback that stays one function while it calls the latest one: the memoized rows it is handed to keep still. */
function useStable<A extends unknown[]>(fn: (...args: A) => void) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args: A) => latest.current(...args), []);
}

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
        {(['next', 'approve', 'return', 'edit', 'seen', 'first', 'help'] as const).map((k) => (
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
 * /manage/admin: the inbox (docs/tech/ADMIN.md "Inbox", "Rework v4"). One stream of rows, most urgent first, filtered
 * by lane (`lane`, in the address) and by venue (`venue`). The list never opens a tile between its rows. Phone: a row
 * pushes the entry's own page (./inbox/pages.tsx `AdminInboxItem`), which moves on to the next entry after a decision;
 * a swipe on the row is the main decision without opening it. Wide web: list left, tile right, J/K/A/R/E/S.
 * Long lists stay fast: the first `LIST_STEP` rows are mounted (more on demand, and the list refills from below as
 * entries are decided), rows are memoized, and claims are their own query (./inbox/decide.ts `useInbox`).
 * The Funde lane is composed there too: events a source found are `inbox.list`'s own entries, what the sources ask and
 * the places OpenStreetMap brought come from the finds queries.
 */
export function AdminInbox({ venue, lane: laneParam }: { venue?: string; lane?: string }) {
  const router = useRouter();
  const wide = useWide();
  const run = useRowAction();
  const decisions = useDecisions();
  const { city } = useCity(); // a new event goes to the admin's current region
  const { inbox, queue, places, questions, all, claims } = useInbox();
  // Rounded to the minute, as the nav badge asks (./panes.tsx `useWaiting`): the same `now`, one subscription.
  const digest = useDigest(queryClock(useNow(), MIN));
  // Only moves the words ("wartet seit …") and lets claims run out; a row re-renders when its words change.
  const clock = useNow();
  // The address leads (a link to `?lane=find`, back and forward); a chip sets both.
  const fromUrl = viewLane(laneParam);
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
  const joined = useJoined();
  const keys = useRef<CardKeys | null>(null);
  const onKeys = useCallback((k: CardKeys | null) => {
    keys.current = k;
  }, []);

  // The page waits for all of it, so nothing arrives above what is already showing.
  const counts = inbox && questions !== undefined && places && digest ? viewCounts(inbox.counts, inbox.entries.filter(isFound).length, questions, places.total) : null;
  // A question of a source blocks "alles erledigt" like any waiting item; a found place is live already and does not (as `look`).
  const clear = !!counts && !!inbox?.clear && questions === 0;
  // The inbox was seen with something in it: clearing it is the moment worth a pop, an already empty one is not.
  const [hadWork, setHadWork] = useState(false);
  if (counts && !clear && !hadWork) setHadWork(true);

  const [text, setText] = useState('');
  const visible = all.filter((e) => inView(e, lane, venue) && matches(text, [e.title, e.venue?.name, text ? rowLines(e, clock) : undefined]));
  // How many rows are mounted, per filter: another lane or venue starts at the top again. (Not `useShown`: that resets
  // only by remounting, and the selection below has to reach past what is mounted.)
  const filter = `${lane}|${venue ?? ''}|${text}`;
  const [mounted, setMounted] = useState({ filter, count: LIST_STEP });
  const count = mounted.filter === filter ? mounted.count : LIST_STEP;
  const shown = visible.length > count ? visible.slice(0, count) : visible;
  // Entries another admin has open are skipped when moving on; the open one always counts.
  const held = heldNow(claims, clock);
  const free = visible.filter((e) => !held.has(e.key) || e.key === picked).map((e) => e.key);
  const brandMoment = clear && lane === 'all' && !venue && !text;
  // Only the desk has an open tile beside the list.
  const selected = !wide ? undefined : visible.some((e) => e.key === picked) ? picked : brandMoment ? undefined : free[0];
  const open = visible.find((e) => e.key === selected);
  /** Desk: the open tile, with its row mounted (J past the last mounted row, or the entry after a decision). */
  const pick = (key: string | undefined) => {
    setPicked(key);
    const at = visible.findIndex((e) => e.key === key);
    if (at >= count) setMounted({ filter, count: Math.ceil((at + 1) / LIST_STEP) * LIST_STEP });
  };

  // "Mehrere freigeben": the ticked keys, undefined while the list is the usual one. Only what is on screen can be ticked.
  const [ticked, setTicked] = useState<ReadonlySet<string>>();
  const [progress, setProgress] = useState<{ done: number; count: number }>();
  const many = shown.filter((e) => bulkable(e) && !held.has(e.key));
  const chosen = ticked ? many.filter((e) => ticked.has(e.key)) : [];
  const tick = useStable((key: string) => {
    const next = new Set(ticked);
    if (!next.delete(key)) next.add(key);
    setTicked(next);
    if (wide) pick(key); // what is ticked is also open beside the list
  });
  const approveMany = () =>
    run(
      async () => {
        let failed = 0;
        // One after the other: each has its own notices and counts on the server, and one that fails leaves the rest alone.
        for (const [done, e] of chosen.entries()) {
          setProgress({ done, count: chosen.length });
          await decisions.reviewItem({ kind: (e as EntryOf<'event' | 'deal' | 'series'>).kind, id: e.id, approve: true }).catch(() => failed++);
        }
        setProgress(undefined);
        setTicked(undefined);
        return { done: chosen.length - failed, failed };
      },
      (r) => [r.done > 0 && t('manage.inbox.many.done', { count: r.done }), r.failed > 0 && t('manage.inbox.many.failed', { count: r.failed })].filter(Boolean).join(' '),
    );

  // Wide web: J/K move, A/R/E/S and 1/2 act on the open tile, ? lists them. Never while a text field has focus.
  useEffect(() => {
    if (!wide || !web) return;
    const onKey = (ev: KeyboardEvent) => {
      if (typing(ev.target as HTMLElement | null)) return;
      const action = keyAction(ev);
      if (!action) return;
      if (action === 'help') setHelp((h) => !h);
      else if (action === 'next' || action === 'prev') pick(step(free, selected, action === 'next' ? 1 : -1));
      else if (keys.current?.[action]) keys.current[action]();
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // A row opens its entry: beside the list at the desk, as its own page on a phone (under this filter, so "next" follows it).
  const openEntry = useStable((key: string) => (wide ? pick(key) : router.push(itemPage(key, lane === 'all' ? undefined : lane, venue))));
  /** Phone: swipe right on a row is its tile's main button, where that needs no second look (./inbox/logic.ts `swipeOf`). */
  const swipe = useStable((e: Entry) => {
    const what = swipeOf(e);
    if (what === 'check') run(() => decisions.checkPlace({ findId: (e as EntryOf<'foundPlace'>).card.findId }), t('manage.admin.saved'));
    else if (what === 'seen') run(() => decisions.seen({ kind: (e as EntryOf<'event' | 'deal' | 'series' | 'place'>).kind, id: e.id }), t('manage.inbox.seenDone'));
    else if (what === 'awareness') run(() => decisions.awareness({ kind: (e as EntryOf<'awareness'>).card.kind, id: (e as EntryOf<'awareness'>).card._id, approve: true }), t('manage.admin.approved'));
    else if (what === 'approve') run(() => decisions.reviewItem({ kind: (e as EntryOf<'event' | 'deal' | 'series' | 'placeChange'>).kind, id: e.id, approve: true }), t('manage.admin.approved'));
  });

  const rows =
    shown.length > 0 ? (
      <Section>
        {shown.map((e, i) => (
          <StaggerRow key={e.key} index={i}>
            <InboxRow entry={e} lines={rowLines(e, clock)} held={held.get(e.key)} selected={wide ? e.key === selected : undefined} onOpen={openEntry} onSwipe={!wide && swipeOf(e) ? swipe : undefined} />
          </StaggerRow>
        ))}
        {visible.length > shown.length ? <MoreRow key="more" rest={visible.length - shown.length} onPress={() => setMounted({ filter, count: count + LIST_STEP })} /> : null}
      </Section>
    ) : null;

  const tickRows = (
    <>
      <Section footer={t('manage.inbox.many.hint')}>
        {many.map((e, i) => (
          <StaggerRow key={e.key} index={i}>
            <InboxRow entry={e} lines={rowLines(e, clock)} ticked={!!ticked?.has(e.key)} onOpen={tick} />
          </StaggerRow>
        ))}
      </Section>
      <Dock
        state={progress ? t('manage.inbox.many.running', progress) : undefined}
        main={<Button icon="check" label={t('manage.inbox.many.approve', { count: chosen.length })} busy={!!progress} disabled={!chosen.length} onPress={approveMany} />}>
        <Button variant="tonal" label={t('common.cancel')} disabled={!!progress} onPress={() => setTicked(undefined)} />
        <Button
          variant="tonal"
          label={t(chosen.length === many.length ? 'manage.inbox.many.none' : 'manage.inbox.many.all')}
          disabled={!!progress}
          onPress={() => setTicked(new Set(chosen.length === many.length ? [] : many.map((e) => e.key)))}
        />
      </Dock>
    </>
  );

  const venueName = all.find((e) => venueOf(e) === venue)?.venue?.name ?? t('manage.inbox.someVenue');
  const lanes = counts ? VIEW_LANES.filter((l) => counts[l] > 0 || l === lane) : [];
  // What needs a decision: not what is live already (`look`, found places).
  const waiting = counts ? VIEW_LANES.reduce((sum, l) => sum + (l === 'look' ? 0 : counts[l]), 0) - (places?.total ?? 0) : 0;
  const cut = (lane === 'all' || lane === 'find') && !venue && (queue?.length ?? 0) > ASKS;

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
            {rows}
          </Appear>
        ) : null}
      </>
    );
  // The last one ticked away by somebody else: back to the usual list.
  else if (ticked && many.length > 0) body = tickRows;
  else if (visible.length === 0) body = <Message icon="cheering-blob" title={t('manage.inbox.laneEmpty')} body={t('manage.inbox.laneEmptyBody')} />;
  else
    body = (
      <View style={{ gap: space.md }}>
        {many.length > 1 ? <Button variant="tonal" icon="check" label={t('manage.inbox.many.start')} style={{ alignSelf: 'flex-start' }} onPress={() => setTicked(new Set())} /> : null}
        {rows}
        {cut ? (
          <Section>
            <ListRow icon="time" title={t('manage.inbox.more')} />
          </Section>
        ) : null}
      </View>
    );

  return (
    <AdminScreen
      title={t('manage.inbox.title')}
      section="inbox"
      pair
      // The quick form is a page of its own (./quick-event.tsx `AdminNewEvent`).
      add={city ? { label: t('manage.admin.finds.addEvent'), onPress: () => router.push('/manage/admin/event/new' as Href) } : undefined}
      detail={
        !wide ? undefined : open ? (
          <InboxCard
            key={open.key}
            entry={open}
            clock={clock}
            // How many items of this venue wait in review: "Alle von … freigeben" on the tile from 2.
            bulk={open.venue ? waitingFrom(all, open.venue.id) : 0}
            wide
            onDecided={() => pick(nextKey(free, open.key))}
            onKeys={onKeys}
          />
        ) : brandMoment ? (
          <AllDone play={hadWork} />
        ) : null
      }>
      {counts && digest ? <StatusLine waiting={waiting} digest={digest} /> : null}
      {/* Name, Place, kind, what is missing: every word a row shows is found. */}
      {counts && digest ? <SearchField label={t('manage.frame.list.search')} onSearch={setText} autoFocus={false} /> : null}
      {counts && digest ? (
        // With the status line, so neither pushes the other down when it arrives.
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {venue ? <Chip label={t('manage.inbox.venueChip', { name: venueName })} selected onPress={() => router.setParams({ venue: undefined })} /> : null}
          <Chip label={t('manage.inbox.all')} selected={lane === 'all'} onPress={() => pickLane('all')} />
          {lanes.map((l) => (
            <Appear key={l}>
              <Chip label={`${t(`manage.inbox.lane.${l}`)} ${countText(counts[l])}`} selected={lane === l} onPress={() => pickLane(lane === l ? 'all' : l)} />
            </Appear>
          ))}
        </View>
      ) : null}
      {counts && digest && !wide ? (
        // The desk has them in its sidebar. Every conversation, answered or not, has its own desk (./talk.tsx); open ones are also entries here.
        <Section>
          <ListRow
            leading={<ThumbIcon icon="replies" />}
            title={t('manage.talk.open')}
            badge={inbox?.counts.message ? { label: countText(inbox.counts.message), tone: 'default' } : undefined}
            href={'/manage/admin/talk' as Href}
          />
        </Section>
      ) : null}
      {joined ? (
        <Appear>
          <InfoCard
            icon="store"
            title={t('manage.inbox.joinedLine', { name: joined.name })}
            action={{
              label: t('manage.inbox.toVenue'),
              onPress: () => {
                setJoined(undefined);
                router.push(`/manage/admin/organizer/${joined.organizerId}` as Href);
              },
            }}
          />
        </Appear>
      ) : null}
      {help && wide ? <KeyHelp /> : null}
      <Swap id={!counts || !digest ? 'loading' : brandMoment ? 'done' : ticked && many.length > 0 ? 'many' : visible.length === 0 ? 'empty' : 'rows'}>{body}</Swap>
      {wide && !help ? <Button variant="plain" icon="help" label={t('manage.inbox.keys.title')} style={{ alignSelf: 'flex-start' }} onPress={() => setHelp(true)} /> : null}
    </AdminScreen>
  );
}
