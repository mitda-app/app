import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { matches } from '@convex/lib/search';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { leaving, ListRow, Section } from '@/components/form';
import { Appear, Pop, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { StoryCard } from '@/components/story-card';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';

import { InfoCard } from '../page';
import { LIST_STEP, StaggerRow } from '../rows';
import { InboxCard, type CardKeys } from './inbox/cards';
import { ASKS, clearStamp, heldNow, inView, setJoined, useDecide, useDecisions, useHeld, useInbox, useJoined, venueOf, waitingFrom, type Entry, type EntryOf } from './inbox/decide';
import { bulkable, isTopic, keyAction, nextKey, step, swipeOf, topicOf, TOPICS, typing, VIEW_LANES, viewLane, type InboxView, type Topic } from './inbox/logic';
import { PlaceNotes } from './inbox/notes';
import { itemPage } from './inbox/pages';
import { aboutOf, entryItem, rowLines, swipeLabel, TickRow } from './inbox/row';
import { Progress, Stamp } from './inbox/stamp';
import { ItemList } from './list';
import { AdminScreen, Dock, ListSkeleton, useDesk } from './panes';
import { remember } from './thing';

const web = process.env.EXPO_OS === 'web';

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
 * /manage/admin/inbox: the Eingang (docs/tech/ADMIN.md "Inbox", "Rework v6"). One list as on every page, most urgent first,
 * filtered by what an entry is about (`lane`, in the address; `complete`: the new places with nothing missing; a lane from a link) and by venue (`venue`); nothing opens by itself. A row opens the entry
 * (`id`, in the address): in the panel at the desk, as its own page on a phone (./inbox/pages.tsx `AdminInboxItem`).
 * After a decision the next entry takes its place. Desk: J/K/A/R/E/S; phone: a swipe is the main decision.
 * Claims are their own query, so an open or a renewal does not resend the list (./inbox/decide.ts `useInbox`).
 * The Funde lane is composed there too: events a source found are `inbox.list`'s own entries, what the sources ask and
 * the places OpenStreetMap brought come from the finds queries.
 */
export function AdminInbox({ venue, lane: laneParam }: { venue?: string; lane?: string }) {
  const router = useRouter();
  const wide = useDesk();
  const run = useRowAction();
  const decisions = useDecisions();
  const settle = useDecide();
  const { city } = useCity(); // a new event goes to the admin's current region
  // The page waits for all of it, so nothing arrives above what is already showing (`counts`).
  const { inbox, queue, places, questions, counts, open: left, all, whole, complete, claims } = useInbox();
  const { stamp, done } = useHeld();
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
  const pickLane = (next: InboxView) => {
    setLane(next);
    router.setParams({ lane: next === 'all' ? undefined : next, id: undefined, via: undefined });
  };
  const { id: picked } = useLocalSearchParams<{ id?: string }>();
  const [help, setHelp] = useState(false);
  const joined = useJoined();
  const keys = useRef<CardKeys | null>(null);
  const onKeys = useCallback((k: CardKeys | null) => {
    keys.current = k;
  }, []);

  // A question of a source blocks "alles erledigt" like any waiting item; a found place is live already and does not (as `look`).
  const clear = !!counts && !!inbox?.clear && questions === 0;
  // The inbox was seen with something in it: clearing it is the moment worth a pop, an already empty one is not.
  const [hadWork, setHadWork] = useState(false);
  if (counts && !clear && !hadWork) setHadWork(true);

  const [text, setText] = useState('');
  // A search also finds the questions waiting behind the first `ASKS`.
  const visible = inView({ all: text ? whole : all, whole, complete }, lane, venue).filter((e) => matches(text, [e.title, e.venue?.name, text ? rowLines(e, clock) : undefined]));
  // Entries another admin has open are skipped when moving on; the open one always counts.
  const held = heldNow(claims, clock);
  const free = visible.filter((e) => !held.has(e.key) || e.key === picked).map((e) => e.key);
  const brandMoment = clear && lane === 'all' && !venue;
  const selected = wide && visible.some((e) => e.key === picked) ? picked : undefined;
  const open = visible.find((e) => e.key === selected);
  // The way back from a relation says the entry's name.
  useEffect(() => {
    if (open) remember({ id: aboutOf(open)?.id ?? open.key, title: open.title });
  }, [open]);
  const about = open && aboutOf(open);
  const pick = (key: string | undefined) => router.setParams({ id: key, via: undefined } as object);

  // "Mehrere freigeben": the ticked keys, undefined while the list is the usual one. Only what is on screen can be ticked.
  const [ticked, setTicked] = useState<ReadonlySet<string>>();
  const [progress, setProgress] = useState<{ done: number; count: number }>();
  const many = visible.slice(0, LIST_STEP).filter((e) => bulkable(e) && !held.has(e.key));
  const chosen = ticked ? many.filter((e) => ticked.has(e.key)) : [];
  const tick = (key: string) => {
    const next = new Set(ticked);
    if (!next.delete(key)) next.add(key);
    setTicked(next);
    if (wide) pick(key); // what is ticked is also open beside the list
  };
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
      // The word of the last decision lies over the next entry: a key only takes it away, nothing is decided unseen.
      if (stamp) clearStamp();
      if (stamp && action !== 'next' && action !== 'prev') return ev.preventDefault();
      if (action === 'help') setHelp((h) => !h);
      else if (action === 'next' || action === 'prev') pick(step(free, selected, action === 'next' ? 1 : -1));
      else if (keys.current?.[action]) keys.current[action]();
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openEntry = (key: string) => (wide ? leaving(() => pick(key)) : router.push(itemPage(key, lane === 'all' ? undefined : lane, venue)));
  /** Phone: swipe right on a row is its tile's main button, where that needs no second look (./inbox/logic.ts `swipeOf`). */
  const swipe = (e: Entry) => {
    const what = swipeOf(e);
    if (what === 'check') settle(e.key, t('manage.admin.saved'), () => decisions.checkPlace({ findId: (e as EntryOf<'foundPlace'>).card.findId }));
    else if (what === 'seen') settle(e.key, t('manage.inbox.seenDone'), () => decisions.seen({ kind: (e as EntryOf<'event' | 'deal' | 'series' | 'place'>).kind, id: e.id }));
    else if (what === 'awareness') settle(e.key, t('manage.admin.approved'), () => decisions.awareness({ kind: (e as EntryOf<'awareness'>).card.kind, id: (e as EntryOf<'awareness'>).card._id, approve: true }));
    else if (what === 'approve') settle(e.key, t('manage.admin.approved'), () => decisions.reviewItem({ kind: (e as EntryOf<'event' | 'deal' | 'series' | 'placeChange'>).kind, id: e.id, approve: true }));
  };

  const venueName = all.find((e) => venueOf(e) === venue)?.venue?.name ?? t('manage.inbox.someVenue');
  // What each chip would show, plus the found places the server holds back.
  const countOf = (topic: Topic) => whole.filter((e) => topicOf(e) === topic).length + (topic === 'place' && places ? places.total - places.places.length : 0);
  const filters: { tag: InboxView; label: string; count: number }[] = TOPICS.map((tag) => ({ tag, label: t(`manage.inbox.topic.${tag}`), count: countOf(tag) }));
  filters.splice(2, 0, { tag: 'complete', label: t('manage.inbox.lane.complete'), count: complete.length }); // beside the Places it is a part of
  // A lane a link opened: its chip is there until it is taken off.
  const linked = VIEW_LANES.find((l) => l === lane && !isTopic(l));
  if (linked) filters.unshift({ tag: linked, label: t(`manage.inbox.lane.${linked}`), count: counts?.[linked] ?? 0 });
  // What needs a decision: not what is live already (`look`, found places).
  const waiting = counts ? VIEW_LANES.reduce((sum, l) => sum + (l === 'look' ? 0 : counts[l]), 0) - (places?.total ?? 0) : 0;
  const cut = (lane === 'all' || lane === 'find') && !venue && (queue?.length ?? 0) > ASKS;

  const list = (
    <ItemList
      fixed
      names={{ when: t('manage.inbox.since') }}
      onSearch={setText}
      filters={filters}
      tag={lane === 'all' ? undefined : lane}
      onTag={(l) => pickLane(viewLane(l))}
      total={TOPICS.reduce((sum, topic) => sum + countOf(topic), 0)}
      tools={
        <>
          {venue ? <Chip label={t('manage.inbox.venueChip', { name: venueName })} selected onPress={() => router.setParams({ venue: undefined })} /> : null}
          {many.length > 1 ? <Button variant="plain" icon="check" label={t('manage.inbox.many.start')} onPress={() => setTicked(new Set())} /> : null}
        </>
      }
      selected={selected}
      footer={cut ? t('manage.inbox.more') : undefined}
      items={visible.map((e) => ({
        ...entryItem(e, clock, held.get(e.key)),
        onPress: () => openEntry(e.key),
        wrap: (row) =>
          swipeOf(e) && !held.has(e.key) ? (
            <SwipeAction edge="start" icon="check" label={swipeLabel(e)} onAction={() => swipe(e)}>
              {row}
            </SwipeAction>
          ) : (
            row
          ),
      }))}
    />
  );

  const tickRows = (
    <>
      <Section footer={t('manage.inbox.many.hint')}>
        {many.map((e, i) => (
          <StaggerRow key={e.key} index={i}>
            <TickRow entry={e} lines={rowLines(e, clock)} ticked={!!ticked?.has(e.key)} onOpen={tick} />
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

  return (
    <AdminScreen
      title={t('manage.inbox.title')}
      section="inbox"
      line={counts ? t('manage.inbox.waiting', { count: waiting }) : undefined}
      // The quick form is a page of its own (./quick-event.tsx `AdminNewEvent`).
      add={city ? { label: t('manage.admin.finds.addEvent'), onPress: () => router.push('/manage/admin/event/new' as Href) } : undefined}
      thing={about && { kind: about.kind, id: about.id }}
      progress={done ? <Progress open={left} /> : undefined}
      over={wide ? <Stamp /> : null}
      detail={
        open ? (
          <InboxCard
            key={open.key}
            entry={open}
            clock={clock}
            // How many items of this venue wait in review: "Alle von … freigeben" on the card from 2.
            bulk={open.venue ? waitingFrom(all, open.venue.id) : 0}
            wide
            onDecided={() => pick(nextKey(free, open.key))}
            // Only while this page is up: elsewhere it is simply back in the list.
            onBack={(key) => web && window.location.pathname.endsWith('/manage/admin/inbox') && pick(key)}
            onKeys={onKeys}
          />
        ) : null
      }>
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
      <PlaceNotes />
      {help && wide ? <KeyHelp /> : null}
      <Swap id={!counts ? 'loading' : ticked && many.length > 0 ? 'many' : brandMoment ? 'done' : 'rows'} style={{ gap: space.xl }}>
        {!counts ? (
          <ListSkeleton rows={6} />
        ) : ticked && many.length > 0 ? (
          tickRows
        ) : brandMoment ? (
          <>
            {/* A search takes their place; the list with its field stays the same one, or the typed text would go. */}
            {text ? null : <AllDone play={hadWork} />}
            {visible.length > 0 || text ? (
              <>
                {text ? null : (
                  <View style={{ gap: space.xxs }}>
                    <SectionHeader title={t('manage.inbox.leftToLook')} />
                    <ThemedText variant="subhead" tone="secondaryLabel">
                      {t('manage.inbox.leftToLookHint')}
                    </ThemedText>
                  </View>
                )}
                {list}
              </>
            ) : null}
          </>
        ) : visible.length === 0 && !text ? (
          <Message icon="cheering-blob" title={t('manage.inbox.laneEmpty')} body={t('manage.inbox.laneEmptyBody')} action={{ label: t('manage.frame.list.showAll'), onPress: () => (router.setParams({ venue: undefined }), pickLane('all')) }} />
        ) : (
          list
        )}
      </Swap>
      {wide && !help ? <Button variant="plain" icon="help" label={t('manage.inbox.keys.title')} style={{ alignSelf: 'flex-start' }} onPress={() => setHelp(true)} /> : null}
    </AdminScreen>
  );
}
