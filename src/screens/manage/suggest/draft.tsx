// "The page in one go" (docs/design/mockups/ai-place.html, section 1; docs/tech/MANAGE.md): one sheet. Name the website or
// the Instagram account → the facts land in the cells they stay in, as they are read → look, correct, take it all over.
// Closing the sheet stops nothing: "Heute" and the Place tab open it where it stands.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { PlaceCard } from '@convex/lib/facts';
import { DRAFT_FACTS, draftHas, MORE_FACTS, type DraftFact, type MoreFact } from '@convex/lib/draftPage';
import { Button } from '@/components/button';
import { Field, Section, ThumbIcon } from '@/components/form';
import { hoursLabel, hoursLines } from '@/components/hours';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/media';
import { Swap } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColor, colors, iconSize, radius, selectFade, space, suggest, useBrand } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { categoryWords } from '@/utils/categories';
import { formatDayDate, formatDay, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { label } from '../facts/kit';
import { factHref } from '../facts/model';
import { SPECS } from '../facts/place';
import { StubRow } from '../page';
import { Fact, Facts } from '../tile';
import { draftCard, type Draft, type Page } from './draft-fact';
import { useSuggestRun } from './run';

const p = (key: string, options?: Record<string, unknown>) => t<string>(`manage.suggest.page.${key}`, options);
const ERROR: Record<string, string> = { 'bad page': 'badPage', 'no page': 'noPage', 'no account': 'noAccount' };
const problem = (code: string) => (ERROR[code] ? p(`error.${ERROR[code]}`) : undefined);

/** A dot that beats while something is read; still under Reduce Motion, green once it is all there. */
function Beat({ done }: { done: boolean }) {
  const brand = useBrand();
  const reduce = useReducedMotion();
  const on = useSharedValue(1);
  useEffect(() => {
    on.set(done || reduce ? 1 : withRepeat(withTiming(suggest.unpicked, { duration: suggest.beat }), -1, true));
  }, [on, done, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: on.get() }));
  return <Animated.View style={[{ width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: done ? categoryColor(['park']).strong : brand.deal }, style]} />;
}

/** What it reads right now, then what to do with what is there. One line, so nothing under it moves. */
function Reading({ text, done }: { text: string; done: boolean }) {
  return (
    <View accessible accessibilityRole={done ? undefined : 'progressbar'} accessibilityLiveRegion="polite" accessibilityLabel={text} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Beat done={done} />
      <Swap id={text} style={{ flex: 1 }}>
        <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
          {text}
        </ThemedText>
      </Swap>
    </View>
  );
}

/** The pictures of their own website, one picked: a Place has one picture. A tap on the picked one leaves it out. */
function Pictures({ urls, picked, onPick }: { urls: string[]; picked: string | null; onPick: (url: string | null) => void }) {
  const brand = useBrand();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: space.sm, paddingVertical: space.xs }}>
      {urls.map((url, i) => {
        const on = url === picked;
        return (
          <Touchable
            key={url}
            accessibilityRole="radio"
            accessibilityLabel={p('pickPicture', { n: i + 1 })}
            accessibilityState={{ checked: on }}
            onPress={() => {
              haptic.select();
              onPick(on ? null : url);
            }}
            style={{ flex: 1, maxWidth: '25%', aspectRatio: 1, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
            <Animated.View style={[{ flex: 1, opacity: on ? 1 : suggest.unpicked }, selectFade]}>
              <Photo uri={url} frame={1} />
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[{ position: 'absolute', right: space.xs, bottom: space.xs, width: iconSize.button, height: iconSize.button, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.selected, opacity: on ? 1 : 0 }, selectFade]}>
              <Icon name="check" size="inline" color={brand.onSelected} />
            </Animated.View>
          </Touchable>
        );
      })}
    </View>
  );
}

type Coming = Draft['events'][number];
const comesText = (e: Coming) => (e.weekly ? p('weekly', { day: formatDay(e.startsAt, 'long') }) : formatTime(e.startsAt));

/** The next events in a cell, a line each. */
function Events({ list }: { list: Coming[] }) {
  return (
    <View style={{ gap: space.xs, paddingVertical: space.xxs }}>
      {list.slice(0, 3).map((e) => (
        <View key={e.title + e.startsAt} style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <ThemedText variant="captionStrong" style={{ minWidth: suggest.post.link - space.lg, fontVariant: ['tabular-nums'] }}>
            {formatDayDate(e.startsAt)}
          </ThemedText>
          <ThemedText variant="label" numberOfLines={1} style={{ flex: 1 }}>
            {e.title}
          </ThemedText>
          <ThemedText variant="caption" tone="secondaryLabel">
            {comesText(e)}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/** How guests will see the page, beside the sheet at the desk: it fills up with the draft. */
function GuestView({ card, d }: { card: PlaceCard; d: Draft }) {
  const now = useNow();
  const categories = d.categories ?? card.categories;
  // Hours nobody confirmed are not what guests will see.
  const hours = d.opened.includes('hours') ? d.hours : card.hours;
  const text = d.description ?? card.description;
  const picture = d.picture ?? card.image;
  return (
    <View style={{ gap: space.md }}>
      <ThemedText variant="label" tone="secondaryLabel">
        {p('guests')}
      </ThemedText>
      <View style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.background }}>
        <Swap id={picture ?? 'none'} style={{ aspectRatio: suggest.post.picture, backgroundColor: categoryColor(categories).soft }}>
          {picture ? <Photo uri={picture} frame={suggest.post.picture} /> : null}
        </Swap>
        <View style={{ padding: space.lg, gap: space.xs }}>
          <Swap id={categories.join()}>
            <ThemedText variant="caption" tone="secondaryLabel">
              {categoryWords(categories).join(' · ')}
            </ThemedText>
          </Swap>
          <ThemedText variant="displayStub">{card.name}</ThemedText>
          {hours ? (
            <ThemedText variant="subhead" tone="secondaryLabel">
              {hoursLabel(hours, now)}
            </ThemedText>
          ) : null}
          {text ? (
            <Swap id={text} style={{ paddingTop: space.sm }}>
              <ThemedText variant="subhead" numberOfLines={5}>
                {text}
              </ThemedText>
            </Swap>
          ) : null}
          {d.events.length > 0 && !d.noEvents ? (
            <View style={{ paddingTop: space.sm }}>
              <ThemedText variant="label">{p('nextHere')}</ThemedText>
              <Events list={d.events} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/**
 * The sheet. `self`: where "Selbst ausfüllen" leads (the editor of the first thing that is missing). `onClose`: the
 * sheet is gone; what is read goes on without it.
 */
export function PageDraft({ placeId, self, onClose }: { placeId: string; self?: Href; onClose: () => void }) {
  const router = useRouter();
  const { height } = useWindowDimensions();
  const page = useQuery(api.draftPage.get, { placeId });
  const card = useQuery(api.facts.place, { placeId });
  const start = useMutation(api.draftPage.start);
  const fix = useMutation(api.draftPage.fix);
  const take = useMutation(api.draftPage.take);
  const { busy, error, setError, run } = useSuggestRun(problem);
  const [typed, setTyped] = useState<string>();
  // Back to the field with a draft already there: another page is taken along.
  const [adding, setAdding] = useState(false);
  const [events, setEvents] = useState(false);

  const d = page?.draft;
  const found = (f: DraftFact) => !!page?.kept.includes(f as never) || (!!d && draftHas(d, f));
  const nothing = !!d && !d.reading && !DRAFT_FACTS.some((f) => found(f) && !page.kept.includes(f as never));
  const failed = d && !d.reading && nothing && d.error ? (problem(d.error) ?? p('nothingHint')) : undefined;
  const step = !d || adding || failed ? 0 : d.reading ? 1 : 2;

  // What was typed; after a page that would not open, that one again; else what we know.
  const value = typed ?? (failed ? d?.label : page?.suggest) ?? '';
  const send = () =>
    run(
      () => start({ placeId, source: value }),
      () => {
        setAdding(false);
        setTyped(undefined);
      },
    );

  if (page && events && d) {
    return (
      <RouteSheet onClose={onClose}>
        <Sheet
          title={p('eventsTitle')}
          body={p('eventsBody')}
          onBack={() => setEvents(false)}
          actions={
            <Button
              variant="tonal"
              label={p(d.noEvents ? 'eventsOn' : 'eventsOff')}
              onPress={() => {
                void run(() => fix({ placeId, noEvents: !d.noEvents }));
                setEvents(false);
              }}
            />
          }>
          <Section>
            {d.events.slice(0, 8).map((e) => (
              <StubRow key={e.title + e.startsAt} time={e.startsAt} day title={e.title} subtitle={e.weekly ? comesText(e) : formatDayDate(e.startsAt)} />
            ))}
          </Section>
        </Sheet>
      </RouteSheet>
    );
  }

  return (
    <RouteSheet onClose={onClose}>
      {!page || !card ? (
        <Sheet title={p('title')} />
      ) : step === 0 ? (
        <Sheet
          title={p('title')}
          body={p('body')}
          onBack={adding && d ? () => setAdding(false) : undefined}
          status={{ text: error ?? failed, error: !!(error ?? failed) }}
          footnote={p('fine')}
          actions={
            <>
              <Button label={p('next')} busy={busy} disabled={value.trim().length < 2} onPress={send} />
              {/* Replaces the sheet's own route: closing it and pushing a page in one tap would race each other. */}
              {self && !adding ? <Button variant="plain" label={p('self')} onPress={() => router.replace(self)} /> : null}
            </>
          }>
          <Section>
            <Field
              label={p('field')}
              icon={/^@|instagram\.com/i.test(value.trim()) ? 'story' : 'link'}
              value={value}
              onChangeText={(text) => {
                setError(undefined);
                setTyped(text);
              }}
              placeholder={p('placeholder')}
              keyboardType="url"
              autoCapitalize="none"
              autoComplete="url"
              onSubmit={send}
              maxLength={200}
            />
          </Section>
        </Sheet>
      ) : (
        <Sheet
          grows
          title={p(step === 1 ? 'coming' : nothing ? 'nothing' : 'done')}
          status={error ? { text: error, error: true } : undefined}
          aside={<GuestView card={card} d={d!} />}
          footnote={step === 1 ? p('close') : nothing ? undefined : fineOf(d!, page.review)}
          actions={
            <Button
              label={p('take')}
              busy={busy}
              disabled={step === 1 || nothing}
              onPress={() =>
                run(
                  () => take({ placeId }),
                  (r) => {
                    onClose();
                    return p(r.hoursWait ? 'takenHours' : 'taken');
                  },
                  { hand: true },
                )
              }
            />
          }>
          <Reading done={step === 2} text={step === 1 ? p('reading', { page: d!.reading }) : p(nothing ? 'nothingHint' : 'tap')} />
          {/* The room of the whole draft from the first moment: the sheet stands still while the cells come in. */}
          <View style={{ minHeight: height * suggest.room }}>
            <Cells
              d={d!}
              card={card}
              kept={page.kept}
              open={(fact) => router.push(fact === 'picture' ? factHref('place', placeId, 'picture') : factHref('draft', placeId, fact))}
              onPicture={(picture) => void run(() => fix({ placeId, picture }))}
              onEvents={() => setEvents(true)}
              onAdd={() => {
                setTyped(d!.instagram ? '' : '@');
                setAdding(true);
              }}
            />
          </View>
        </Sheet>
      )}
    </RouteSheet>
  );
}

/** What the tap does, in full: what goes live, what we look at first, what still waits. */
function fineOf(d: Draft, review: boolean) {
  return [p(review ? 'fineReview' : 'fineAll'), d.picture ? p('finePicture') : null].filter(Boolean).join(' ');
}

const isMore = (f: DraftFact): f is MoreFact => (MORE_FACTS as readonly DraftFact[]).includes(f);

/** The draft's cells, each in its place for good: a cell comes once it and every one before it is read, so nothing moves twice. */
function Cells({
  d,
  card,
  kept,
  open,
  onPicture,
  onEvents,
  onAdd,
}: {
  d: Draft;
  card: PlaceCard;
  kept: string[];
  open: (fact: Exclude<DraftFact, 'events'>) => void;
  onPicture: (url: string | null) => void;
  onEvents: () => void;
  onAdd: () => void;
}) {
  const from = p(d.instagram ? 'fromAccount' : 'fromSite', { name: d.label.replace('@', '') });
  const foot = (fact: string, source = from) => (kept.includes(fact) || d.opened.includes(fact) ? p('own') : p('from', { mark: t('manage.suggest.mark'), source }));
  const state = (fact: string, there: boolean) => (!there ? ('missing' as const) : kept.includes(fact) || d.opened.includes(fact) ? ('ok' as const) : ('guess' as const));

  const hours = kept.includes('hours') ? card.hours : d.hours;
  const categories = kept.includes('categories') ? card.categories : (d.categories ?? []);
  const text = kept.includes('description') ? (card.pendingChange?.description ?? card.description) : d.description;
  // What else the page says: a cell only where it says something they have not set themselves.
  const drafted = draftCard(card, d);
  const more = (f: MoreFact) => <Fact label={label(f)} value={SPECS.find((s) => s.fact === f)?.value(drafted) ?? ''} state={state(f, true)} foot={f === 'awareness' ? p('awarenessWait') : foot(f)} onPress={() => open(f)} />;
  const cells: Record<Exclude<DraftFact, MoreFact>, ReactNode> = {
    hours: (
      <Fact
        label={label('hours')}
        value={hoursLines(hours)?.join('\n') ?? t('manage.facts.verb.fillIn')}
        lines={6}
        state={state('hours', !!hours)}
        foot={!hours ? undefined : kept.includes('hours') ? p('own') : p(d.opened.includes('hours') ? 'hoursOk' : 'hoursWait')}
        onPress={kept.includes('hours') ? undefined : () => open('hours')}
      />
    ),
    categories: (
      <Fact
        label={label('categories')}
        value={categoryWords(categories).join(', ') || t('manage.facts.verb.pick')}
        state={state('categories', categories.length > 0)}
        foot={categories.length > 0 ? foot('categories') : undefined}
        onPress={kept.includes('categories') ? undefined : () => open('categories')}
      />
    ),
    description: (
      <Fact
        wide
        label={label('description')}
        value={text || t('manage.facts.verb.write')}
        lines={6}
        state={state('description', !!text)}
        foot={text ? foot('description', p(d.instagram ? 'writtenAccount' : 'written')) : undefined}
        onPress={kept.includes('description') ? undefined : () => open('description')}
      />
    ),
    picture: kept.includes('picture') ? (
      <Fact wide label={p('picture')} value={t('manage.facts.value.picture')} foot={p('own')} />
    ) : d.pictures.length > 0 ? (
      <Fact wide label={p('picture')} value="" state={state('picture', !!d.picture)} foot={foot('picture')}>
        <Pictures urls={d.pictures} picked={d.picture} onPick={onPicture} />
      </Fact>
    ) : (
      <Fact wide label={p('picture')} value={p('noPicture')} state="missing" foot={p(d.instagram ? 'noPictureAccount' : 'noPictureHint')} onPress={() => open('picture')} />
    ),
    events:
      d.events.length > 0 ? (
        <Fact wide label={p('events')} value={p('eventsLeft')} state={d.noEvents ? 'ok' : 'guess'} foot={d.noEvents ? p('own') : foot('events')} onPress={onEvents}>
          {d.noEvents ? undefined : <Events list={d.events} />}
        </Fact>
      ) : (
        <Fact wide label={p('events')} value={p(d.instagram ? 'noEventsSite' : 'noEvents')} state="missing" foot={p('noEventsHint')} onPress={onAdd} />
      ),
  };
  // Each once all before it are there. While it reads, what was not found is not shown as missing yet: it may be the next page's.
  const until = d.reading ? DRAFT_FACTS.findIndex((f) => !d.settled.includes(f)) : -1;
  // A link a Place we still review can't set itself is not offered (`canBook`).
  const shown = (until < 0 ? DRAFT_FACTS : DRAFT_FACTS.slice(0, until)).filter((f) => !isMore(f) || (draftHas(d, f) && !kept.includes(f) && (f !== 'booking' || card.canBook)));
  return (
    <Facts>
      {shown.map((f, i) => (
        <StaggerIn key={f} index={i} style={f === 'description' || f === 'picture' || f === 'events' ? styles.whole : styles.half}>
          {isMore(f) ? more(f) : cells[f]}
        </StaggerIn>
      ))}
    </Facts>
  );
}

const styles = StyleSheet.create({ half: { flexGrow: 1, flexBasis: '45%' }, whole: { flexGrow: 1, flexBasis: '100%' } });

/** Whether reading their own page can fill something that is missing. Hours that only wait for their yes are read already. */
export const readable = (page: Page | undefined, gaps: readonly { key: string }[]) =>
  !!page && (!!page.draft || gaps.some((g) => g.key !== 'tags' && g.key !== 'hoursDays' && !(g.key === 'hours' && page.hoursWait)));

/** The way in on the Place tab, while something is missing or a draft waits. */
export function draftRow(page: Page | undefined) {
  const d = page?.draft;
  return { title: p(d ? (d.reading ? 'openReading' : 'open') : 'row'), subtitle: p(d ? (d.reading ? 'openReadingLine' : 'openLine') : 'rowHint'), leading: <ThumbIcon icon="link" family="blue" /> };
}
