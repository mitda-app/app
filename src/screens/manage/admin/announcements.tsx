import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { View, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ART_GROUPS, AUDIENCES, inLang, isLink, pushCopy, sourceOf, tidyVersion, type Audience } from '@convex/lib/announce';
import { DAY, MIN } from '@convex/lib/time';
import { AnnouncementCard, crewOf } from '@/components/announcement';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoiceChips, DateTimeField, Field, ListRow, Section, SwitchRow, useLeaveGuard, type BadgeSpec } from '@/components/form';
import { Message } from '@/components/screen-state';
import { Sheet, useGoBack } from '@/components/sheet';
import { BlobPicture } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, iconSize, radius, space, usePoster } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { deviceValue } from '@/utils/device-value';
import { formatDayDate, formatShort, formatStamp } from '@/utils/format';

import { useBinned } from '../bin';
import { DangerButton, NotFound, SegmentedRow } from '../page';
import { copyOf, draftFrom, draftOf, endModes, fieldsOf, pageOf, PAGES, startAt, startModes, TEMPLATES, type Draft } from './announcements-model';
import { ItemList } from './list';
import { AdminScreen, dots, ListOrDetail, ListSkeleton, PaneHead, SearchField, Submit, useSelection, type PaneProps } from './panes';

type Stored = NonNullable<FunctionReturnType<typeof api.announcements.adminGet>>;
type Row = FunctionReturnType<typeof api.announcements.adminList>[number];
type Target = Stored['target'];
type Part = 'art' | 'count' | 'text' | 'link' | 'who' | 'when' | 'publish';
/** The moment the card on top is shown at. */
type Moment = 'now' | 'hour' | 'zero' | 'en';
/** The English an admin typed; `null` while they have not touched it. */
type English = { title: string; body: string; button: string; after: { title: string; body: string; button: string } };

const a = (key: string, options?: Record<string, unknown>) => t(`manage.announce.${key}`, options);
const path = (id: string) => `/manage/admin/announcements/${id}`;
const clean = (text: string) => text.trim() || undefined;
const SHOWN = 8; // rows of a search in the link sheet

type RowState = 'draft' | 'soon' | 'on' | 'over';
const stateOf = (row: Pick<Row, 'status' | 'startsAt' | 'endsAt'>, now: number): RowState => (row.status === 'draft' ? 'draft' : now < row.startsAt ? 'soon' : now < row.endsAt ? 'on' : 'over');
const stateLine = (row: Pick<Row, 'status' | 'startsAt' | 'endsAt'>, now: number) => {
  const state = stateOf(row, now);
  return a(`state.${state}`, { date: formatStamp(state === 'soon' ? row.startsAt : row.endsAt) });
};

/** An announcement's drawing on the poster's colour: a row's thumbnail, or (`tile`) a picture to pick. */
function ArtThumb({ art, tile, picked, small }: { art: string; tile?: boolean; picked?: boolean; small?: boolean }) {
  const p = usePoster();
  const crew = crewOf(art);
  // Three tiles side by side on a phone.
  const size = tile ? iconSize.illustration * 0.8 : small ? control.sm : control.lg;
  // RN renders CSS gradients natively since 0.80; the type still lacks them.
  const bg = { backgroundColor: p.bg, backgroundImage: p.gradient } as ViewStyle;
  return (
    <View style={[{ width: size, height: size, borderRadius: tile ? radius.xl : radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', borderWidth: space.xs, borderColor: picked ? colors.label : 'transparent' }, bg]}>
      {/* The crew as a crew: three small ones, shoulder to shoulder. */}
      {crew.length > 1 ? (
        <View style={{ flexDirection: 'row' }}>
          {crew.map((name, i) => (
            <View key={name} style={{ marginLeft: i ? -size * 0.1 : 0 }}>
              <BlobPicture name={name} size={size * 0.36} />
            </View>
          ))}
        </View>
      ) : (
        <BlobPicture name={crew[0]} size={size * 0.64} />
      )}
    </View>
  );
}

// --- The sheets of the builder: one per part of the card, or per row under it ---

type SheetProps = { draft: Draft; set: (patch: Partial<Draft>) => void; onClose: () => void };
const Done = ({ onClose }: { onClose: () => void }) => <Button label={t('common.done')} onPress={onClose} />;

/** The drawing as tiles, by season. */
function ArtSheet({ draft, set, onClose }: SheetProps) {
  return (
      <Sheet title={a('art')} actions={<Done onClose={onClose} />}>
        {/* By season, so the one for the moment is found without reading them all. */}
        {(Object.keys(ART_GROUPS) as (keyof typeof ART_GROUPS)[]).map((group) => (
          <View key={group} style={{ gap: space.sm }}>
            <ThemedText variant="headline">{a(`artGroups.${group}`)}</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {ART_GROUPS[group].map((art) => (
                <Touchable key={art} onPress={() => set({ art })} accessibilityRole="radio" accessibilityLabel={a(`arts.${art}`)} accessibilityState={{ checked: art === draft.art }}>
                  <ArtThumb art={art} tile picked={art === draft.art} />
                </Touchable>
              ))}
            </View>
          </View>
        ))}
      </Sheet>
  );
}

/** The count: big, as a sticker, or none, and what it counts to. */
function CountSheet({ draft, set, onClose }: SheetProps) {
  const look = draft.counts ? draft.style : 'none';
  return (
    <Sheet title={a('countdown')} actions={<Done onClose={onClose} />}>
      <ChoiceChips
        single
        options={(['number', 'sticker', 'none'] as const).map((value) => ({ value, label: a(`style.${value}`) }))}
        value={[look]}
        onChange={([next]) => next && set(next === 'none' ? { counts: false } : { counts: true, style: next })}
      />
      {draft.counts ? (
        <Section>
          <DateTimeField label={a('to')} value={draft.to} onChange={(to) => set({ to })} mode="datetime" />
        </Section>
      ) : null}
    </Sheet>
  );
}

/** The words of the card as it is shown (`zero`: the closing ones), with their English under them. */
function TextSheet({ draft, set, onClose, zero, en, setEn }: SheetProps & { zero: boolean; en: English; setEn: (next: English) => void }) {
  const words = zero ? draft.after : draft;
  const write = (patch: { title?: string; body?: string }) => set(zero ? { after: { ...draft.after, ...patch } } : patch);
  const english = zero ? en.after : en;
  const writeEn = (patch: { title?: string; body?: string }) => setEn(zero ? { ...en, after: { ...en.after, ...patch } } : { ...en, ...patch });
  return (
      <Sheet title={a(zero ? 'textZero' : 'text')} actions={<Done onClose={onClose} />}>
        <Section footer={zero ? a('zeroHint') : undefined}>
          <Field label={a('big')} hint={zero ? undefined : a('bigHint')} value={words.title} onChangeText={(title) => write({ title })} maxLength={80} />
          <Field label={a('small')} value={words.body} onChangeText={(body) => write({ body })} multiline maxLength={200} />
        </Section>
        <Section title={a('english')} footer={a('englishHint')}>
          <Field label={a('big')} value={english.title} onChangeText={(title) => writeEn({ title })} maxLength={120} />
          <Field label={a('small')} value={english.body} onChangeText={(body) => writeEn({ body })} multiline maxLength={300} />
        </Section>
      </Sheet>
  );
}

/** Events or places to pick one from, with a search: the Drop's candidates, of the coming three months. */
function Finder({ kind, citySlug, now, onPick }: { kind: 'event' | 'place'; citySlug: string; now: number; onPick: (url: string, target: NonNullable<Target>) => void }) {
  const [search, setSearch] = useState('');
  const found = useKept(useQuery(api.drop.candidates, { citySlug, from: now, to: now + 90 * DAY, search }));
  const rows = found?.filter((c) => c.kind === kind).slice(0, SHOWN);
  return (
    <>
      <SearchField label={a(`find.${kind}`)} onSearch={setSearch} />
      {!rows ? <ListSkeleton rows={3} /> : rows.length === 0 ? <Message icon="search" title={a('findNone')} /> : null}
      <Section>
        {rows?.map((c) => (
          <ListRow
            key={c.id}
            icon={kind === 'event' ? 'calendar' : 'place'}
            title={c.title}
            subtitle={[c.startsAt != null && formatShort(c.startsAt), c.placeName].filter(Boolean).join(' · ') || undefined}
            titleLines={2}
            accessory={null}
            onPress={() => onPick(`/${kind === 'event' ? 'e' : 'p'}/${c.id}`, { kind, name: c.title, startsAt: c.startsAt, gone: false })}
          />
        ))}
      </Section>
    </>
  );
}

const KINDS = [
  ['event', 'calendar'],
  ['place', 'place'],
  ['guide', 'list'],
  ['page', 'home'],
  ['own', 'link'],
  ['none', 'close'],
] as const;
type Kind = (typeof KINDS)[number][0];

/**
 * Where the button leads, in two steps: what kind of thing, then the thing itself from a list. An address is only typed
 * under "Eigener Link". Picking an event offers its start as the countdown.
 */
function LinkSheet({ draft, set, onClose, zero, now, setTarget }: SheetProps & { zero: boolean; now: number; setTarget: (target: Target) => void }) {
  const { slug } = useCity();
  const words = zero ? draft.after : draft;
  const write = (patch: { button?: string; url?: string }) => set(zero ? { after: { ...draft.after, ...patch } } : patch);
  const [step, setStep] = useState<Kind | 'kinds' | { offer: number }>('kinds');
  const [own, setOwn] = useState(words.url && !pageOf(words.url) && !words.url.startsWith('/e/') && !words.url.startsWith('/p/') && !words.url.startsWith('/lists/') ? words.url : '');
  const guides = useQuery(api.guides.adminList, step === 'guide' ? { citySlug: draft.citySlug || slug } : 'skip');

  /** A target is picked: the button gets a word if it has none, and an event ahead offers its start as the countdown. */
  const pick = (url: string, target: Target) => {
    write({ url, button: words.button.trim() || a('buttonDefault') });
    setTarget(target);
    if (!zero && target?.kind === 'event' && target.startsAt && target.startsAt > now && !(draft.counts && draft.to === target.startsAt)) setStep({ offer: target.startsAt });
    else onClose();
  };
  const choose = (kind: Kind) => {
    if (kind !== 'none') return setStep(kind);
    write({ url: '', button: '' });
    setTarget(null);
    onClose();
  };

  const title = typeof step === 'object' ? a('offer') : step === 'kinds' ? a(zero ? 'linkTitleZero' : 'linkTitle') : a(`kinds.${step}.title`);
  return (
      <Sheet
        title={title}
        body={typeof step === 'object' ? formatStamp(step.offer) : undefined}
        actions={
          typeof step === 'object' ? (
            <Button
              icon="time"
              label={a('offerApply')}
              onPress={() => {
                set({ counts: true, to: step.offer });
                onClose();
              }}
            />
          ) : step === 'own' ? (
            <Button label={a('ownApply')} disabled={!isLink(own.trim())} onPress={() => pick(own.trim(), null)} />
          ) : step === 'kinds' ? (
            <Done onClose={onClose} />
          ) : undefined
        }>
        {step === 'kinds' ? (
          <>
            <Section>
              <Field label={a('button')} value={words.button} onChangeText={(button) => write({ button })} maxLength={30} />
            </Section>
            <Section>
              {KINDS.map(([kind, icon]) => (
                <ListRow key={kind} icon={icon} title={a(`kinds.${kind}.title`)} subtitle={a(`kinds.${kind}.hint`)} accessory={kind === 'none' ? null : 'chevron'} onPress={() => choose(kind)} />
              ))}
            </Section>
          </>
        ) : step === 'event' || step === 'place' ? (
          <Finder kind={step} citySlug={draft.citySlug || slug} now={now} onPick={pick} />
        ) : step === 'guide' ? (
          !guides ? (
            <ListSkeleton rows={3} />
          ) : (
            <Section>
              {guides.guides.filter((g) => g.status === 'published').length === 0 ? <Message icon="list" title={a('guidesNone')} /> : null}
              {guides.guides
                .filter((g) => g.status === 'published')
                .map((g) => (
                  <ListRow key={g._id} icon="list" title={g.title} subtitle={g.authorName || undefined} accessory={null} onPress={() => pick(`/lists/${g.slug}`, { kind: 'guide', name: g.title, startsAt: null, gone: false })} />
                ))}
            </Section>
          )
        ) : step === 'page' ? (
          <ChoiceChips single options={PAGES[draft.audience].map(([key, url]) => ({ value: url as string, label: a(`pages.${key}`) }))} value={[words.url]} onChange={([url]) => url && pick(url, null)} />
        ) : step === 'own' ? (
          <Section footer={a('ownHint')}>
            <Field label={a('own')} value={own} onChangeText={setOwn} maxLength={300} autoCapitalize="none" />
          </Section>
        ) : null}
      </Sheet>
  );
}

/** Who gets it: guests or venues, one region or all, and from which version on. */
function WhoSheet({ draft, set, onClose, regions }: SheetProps & { regions: { value: string; label: string }[] }) {
  return (
      <Sheet title={a('who')} actions={<Done onClose={onClose} />}>
        <SegmentedRow options={AUDIENCES.map((value) => ({ value, label: a(`audience.${value}`) }))} value={draft.audience} onChange={(audience: Audience) => set({ audience })} />
        {/* Venues always have an account. */}
        {draft.audience === 'guests' ? (
          <ChoiceChips single options={(['', 'yes', 'no'] as const).map((value) => ({ value, label: a(`account.${value || 'all'}`) }))} value={[draft.account]} onChange={([next]) => set({ account: next ?? '' })} />
        ) : null}
        <ChoiceChips single options={regions} value={[draft.citySlug]} onChange={([next]) => set({ citySlug: next ?? '' })} />
        {/* Either, both (a range) or none: one announcement reaches every version on one side of a release. */}
        <Section title={a('versions')} footer={a('versionsHint')}>
          <Field label={a('minVersion')} value={draft.minVersion} onChangeText={(minVersion) => set({ minVersion })} placeholder={Constants.expoConfig?.version} maxLength={14} autoCapitalize="none" />
          <Field label={a('belowVersion')} value={draft.belowVersion} onChangeText={(belowVersion) => set({ belowVersion })} placeholder={Constants.expoConfig?.version} maxLength={14} autoCapitalize="none" />
        </Section>
      </Sheet>
  );
}

/** When it runs, in words: a date only where no choice fits. And whether it can be closed. */
function WhenSheet({ draft, set, onClose, now, startsAt, endsAt }: SheetProps & { now: number; startsAt: number; endsAt: number }) {
  return (
      <Sheet title={a('when')} actions={<Done onClose={onClose} />}>
        <Section title={a('startLabel')}>
          <ChoiceChips
            single
            options={startModes(now).map((value) => ({ value, label: a(`starts.${value}`) }))}
            value={[draft.start.mode]}
            onChange={([mode]) => mode && set({ start: { mode, at: startAt(mode, now, startsAt) } })}
          />
          {draft.start.mode === 'date' ? <DateTimeField label={a('startLabel')} value={draft.start.at} onChange={(at) => set({ start: { mode: 'date', at } })} mode="datetime" /> : null}
        </Section>
        <Section title={a('endLabel')}>
          <ChoiceChips
            single
            options={endModes(draft.counts).map((value) => ({ value, label: a(`ends.${value}`) }))}
            value={[draft.end.mode === 'count' && !draft.counts ? 'day' : draft.end.mode]}
            onChange={([mode]) => mode && set({ end: { mode, at: endsAt } })}
          />
          {draft.end.mode === 'date' ? (
            <DateTimeField label={a('endLabel')} value={draft.end.at} onChange={(at) => set({ end: { mode: 'date', at } })} mode="datetime" error={endsAt > startsAt ? undefined : a('untilError')} />
          ) : null}
        </Section>
        <Section>
          <SwitchRow icon="close" label={a('closable')} hint={a('closableHint')} value={draft.closable} onValueChange={(closable) => set({ closable })} />
        </Section>
      </Sheet>
  );
}

/** A push as the phone shows it. */
function PushPreview({ title, body }: { title: string; body?: string }) {
  return (
    <Card>
      <ThemedText variant="headline">{title}</ThemedText>
      {body ? <ThemedText tone="secondaryLabel">{body}</ThemedText> : null}
    </Card>
  );
}

// --- The builder's state, shared with its sheets ---

/**
 * What the builder holds while it is on screen. Its sheets are routes of their own (`AnnounceSheet`), so the OS
 * presents them; they read and change the same draft through this value.
 */
type Builder = {
  draft: Draft;
  targets: { main: Target; after: Target };
  typed: English | null;
  moment: Moment;
  now: number;
  stored?: Pick<Stored, '_id' | 'status' | 'pushedAt' | 'en'>;
};
const builder = deviceValue<Builder | null>(null);
const useBuilder = () => useSyncExternalStore(builder.subscribe, builder.get, builder.get);
const change = (patch: Partial<Builder>) => {
  const b = builder.get();
  if (b) builder.set({ ...b, ...patch });
};
const setDraft = (patch: Partial<Draft>) => {
  const b = builder.get();
  if (b) builder.set({ ...b, draft: { ...b.draft, ...patch } });
};
// Set by the builder while it is on screen: what the publish sheet tells it after a save.
const told: { saved?: (id: Id<'announcements'>) => void } = {};

/** What follows from the draft: the fields of a save, whether the closing texts are being worked on, and the English. */
function read(b: Builder) {
  const fields = fieldsOf(b.draft, b.now);
  const zero = b.moment === 'zero' && b.draft.counts;
  // The English: what the admin typed here, else the server's while it is still that of this German.
  const of = sourceOf(fields);
  const theirs = b.stored?.en && b.stored.en.of === of ? b.stored.en : null;
  const en: English = b.typed ?? { title: theirs?.title ?? '', body: theirs?.body ?? '', button: theirs?.button ?? '', after: { title: theirs?.after?.title ?? '', body: theirs?.after?.body ?? '', button: theirs?.after?.button ?? '' } };
  const said = (e: { title: string; body: string; button: string }) => ({ title: e.title.trim(), body: clean(e.body), button: clean(e.button) });
  const enStored = en.title.trim() ? { ...said(en), after: fields.countdown?.after && en.after.title.trim() ? said(en.after) : undefined } : null;
  return { fields, zero, of, en, enStored };
}
/** What `save` gets. The English only when the admin typed one. */
const saveArgs = (b: Builder, status: 'draft' | 'published') => {
  const { fields, enStored } = read(b);
  return { id: b.stored?._id, citySlug: b.draft.citySlug || undefined, status, ...fields, en: b.typed && enStored ? enStored : undefined };
};
const useRegions = (draft: Draft) => {
  const { slug, city } = useCity();
  return [{ value: '', label: a('everywhere') }, ...[...new Set([slug, ...(draft.citySlug ? [draft.citySlug] : [])])].map((s) => ({ value: s, label: s === slug ? (city?.name ?? s) : s }))];
};
const whoLine = (draft: Draft, regions: { value: string; label: string }[]) => {
  // "Gäste mit Konto in Chemnitz": the account limit is part of who.
  const who = draft.audience === 'guests' && draft.account ? a(`accountWho.${draft.account}`) : a(`audience.${draft.audience}`);
  return draft.citySlug ? a('whoIn', { who, region: regions.find((r) => r.value === draft.citySlug)?.label }) : a('whoAll', { who });
};
const whenLine = (b: Builder, startsAt: number, endsAt: number) =>
  `${b.draft.start.mode === 'now' && b.stored?.status !== 'published' ? a('startLine.now') : a('startLine.at', { date: formatStamp(startsAt) })} · ${a('endLine', { date: formatStamp(endsAt) })}`;
/** Which versions get it, in words. */
const versionLine = (draft: Draft) => {
  const [from, below] = [draft.minVersion.trim(), draft.belowVersion.trim()];
  return from && below ? a('versionBetween', { from, below }) : from ? a('versionFrom', { version: from }) : below ? a('versionBelow', { version: below }) : a('versionAll');
};
const linkName = (url: string, target: Target) => target?.name ?? (pageOf(url) ? a(`pages.${pageOf(url)}`) : url);
/** A button and its link come together, here and at zero. */
const paired = (text: string, link: string) => !text.trim() === !link.trim() && (!link.trim() || isLink(link.trim()));

/** "Das passiert": what publishing does, before it does it. Saves by itself and tells the builder. */
function PublishSheet({ b }: { b: Builder }) {
  const back = useGoBack();
  const { busy, error, run } = useRun();
  const save = useMutation(api.announcements.save);
  const regions = useRegions(b.draft);
  const { draft } = b;
  const { fields } = read(b);
  const { countdown, startsAt, endsAt } = fields;
  const pushes = draft.push && !b.stored?.pushedAt;
  const reach = useQuery(api.announcements.reach, pushes ? { audience: draft.audience, citySlug: draft.citySlug || undefined, now: b.now } : 'skip');
  const publish = async () => {
    let id: Id<'announcements'> | undefined;
    const ok = await run(async () => {
      id = await save(saveArgs(b, 'published'));
    }, a('published'));
    if (!ok || !id) return;
    back();
    told.saved?.(id);
  };
  return (
    <Sheet title={a('happens')} status={{ text: error, error: true }} actions={<Button label={a('publish')} busy={busy} onPress={() => void publish()} />}>
      <Section>
        <ListRow leading={<ArtThumb art={draft.art} />} title={draft.title} subtitle={draft.button.trim() ? a('linkOpens', { button: draft.button.trim(), name: linkName(draft.url, b.targets.main) }) : undefined} />
        <ListRow icon="person" title={whoLine(draft, regions)} subtitle={whenLine(b, startsAt, endsAt)} />
        {pushes ? <ListRow icon="bell" title={a('sumPush', { count: reach ?? 0 })} subtitle={a('sumPushHint')} /> : null}
        {countdown ? <ListRow icon="time" title={countdown.after ? a('sumZero', { title: countdown.after.title }) : a('sumZeroPlain')} /> : null}
      </Section>
    </Sheet>
  );
}

/**
 * /announce-sheet?part=…: one sheet of the builder, as a route, so the OS presents it (it slides in, takes touches and
 * scrolls when it is long). Opened by address without a builder behind it, it steps back.
 */
export function AnnounceSheet({ part }: { part?: string }) {
  const b = useBuilder();
  const back = useGoBack();
  const regions = useRegions(b?.draft ?? ({ citySlug: '' } as Draft));
  useEffect(() => {
    if (!b) back();
  }, [b, back]);
  if (!b) return null;
  const { fields, zero, en } = read(b);
  const props = { draft: b.draft, set: setDraft, onClose: back };
  if (part === 'art') return <ArtSheet {...props} />;
  if (part === 'count') return <CountSheet {...props} />;
  if (part === 'text') return <TextSheet {...props} zero={zero} en={en} setEn={(typed) => change({ typed })} />;
  if (part === 'link') return <LinkSheet {...props} zero={zero} now={b.now} setTarget={(next) => change({ targets: zero ? { ...b.targets, after: next } : { ...b.targets, main: next } })} />;
  if (part === 'who') return <WhoSheet {...props} regions={regions} />;
  if (part === 'when') return <WhenSheet {...props} now={b.now} startsAt={fields.startsAt} endsAt={fields.endsAt} />;
  return <PublishSheet b={b} />;
}

/** How many accounts the push would go to; skipped while there is none to send. */
// The clock rounded, so the count moves on without a new subscription each minute; the last count stays while it does.
const useReach = (draft: Draft, unsent: boolean, now: number) => {
  const on = draft.push && unsent;
  return useKept(useQuery(api.announcements.reach, on ? { audience: draft.audience, citySlug: draft.citySlug || undefined, now: queryClock(now) } : 'skip'), on && `${draft.audience}:${draft.citySlug}`);
};

// --- The builder ---

// Which editor set `builder` last: an editor that goes clears it only while it is still its own (the next one sets
// it while rendering, before the last one's cleanup runs).
let builderOwner = 0;
/** What the leave guard compares: the parts of the builder a save stores. */
const snap = (draft: Draft, targets: Builder['targets'], typed: Builder['typed']) => JSON.stringify([draft, targets, typed]);

function Editor({ stored, from = stored, initial, now, swap, done }: { stored?: Stored; /** Whose link targets to start with: the stored one, or the one copied. */ from?: Stored; initial: Draft; now: number } & Pick<PaneProps, 'swap' | 'done'>) {
  const router = useRouter();
  const { busy, error, run } = useRun();
  const save = useMutation(api.announcements.save);
  const test = useMutation(api.announcements.test);
  const remove = useMutation(api.announcements.remove);
  const binned = useBinned();
  // The draft lives in `builder`, so the sheets (routes of their own) work on the same one. Set once, when this mounts.
  const [mine] = useState(() => {
    builder.set({ draft: initial, targets: { main: from?.target ?? null, after: from?.afterTarget ?? null }, typed: null, moment: 'now', now, stored });
    return ++builderOwner;
  });
  // Gone with the editor: a sheet opened by address afterwards finds no builder and steps back.
  useEffect(
    () => () => {
      if (builderOwner === mine) builder.set(null);
    },
    [mine],
  );
  const [clean, setClean] = useState(() => snap(initial, { main: from?.target ?? null, after: from?.afterTarget ?? null }, null));
  // What the server knows changes under an open builder: the model's English arrives, the push goes out.
  useEffect(() => change({ stored }), [stored]);
  const open = (part: Part) => router.push({ pathname: '/announce-sheet', params: { part } } as unknown as Href);
  const b = useBuilder();
  const allow = useLeaveGuard(!!b && snap(b.draft, b.targets, b.typed) !== clean);
  useEffect(() => {
    told.saved = (id) => {
      change({ typed: null });
      const saved = builder.get();
      if (saved) setClean(snap(saved.draft, saved.targets, saved.typed));
      if (!stored) {
        allow();
        swap(id);
      }
    };
    return () => {
      told.saved = undefined;
    };
  }, [stored, swap, allow]);
  const regions = useRegions(b?.draft ?? initial);
  const reach = useReach(b?.draft ?? initial, !stored?.pushedAt, now);
  if (!b) return null;

  const { draft, targets, moment } = b;
  const { fields, zero, of, enStored } = read(b);
  const { countdown, startsAt, endsAt } = fields;
  const published = stored?.status === 'published';
  // The closing texts are what is worked on while the card is shown at zero.
  const words = zero ? draft.after : draft;
  const target = zero ? targets.after : targets.main;

  // Who has no account has no phone we could send to.
  const noAccount = fields.account === 'no';
  const versions = [tidyVersion(draft.minVersion), tidyVersion(draft.belowVersion)];
  const valid = !versions.includes(null) && !!draft.title.trim() && endsAt > startsAt && paired(draft.button, draft.url) && (!countdown?.after || paired(draft.after.button, draft.after.url));

  // The card on top: the fields as they are, at the picked moment, in English where that is asked and there is one.
  const shown = moment === 'en' && enStored ? inLang({ ...fields, en: { ...enStored, of } }, 'en') : fields;
  const at = !countdown ? undefined : moment === 'hour' ? countdown.to - 42 * MIN - 7000 : zero ? countdown.to : undefined;
  const moments: Moment[] = ['now', ...(draft.counts ? (['hour', 'zero'] as const) : []), ...(enStored ? (['en'] as const) : [])];
  // The push as it will read when it goes out, at the start.
  const pushText = pushCopy(fields, startsAt, 'de');

  const commit = (status: 'draft' | 'published', doneText: string) =>
    run(async () => {
      const id = await save(saveArgs(b, status));
      told.saved?.(id);
    }, doneText);

  return (
    <>
      <PaneHead leading={<ArtThumb art={draft.art} />} title={stored?.title || a('new')} badge={stored ? groupBadge(stateOf(stored, now)) : null} note={stored ? { text: stateLine(stored, now), light: stateOf(stored, now) === 'on' ? 'ok' : undefined } : null} />
      {moments.length > 1 ? <ChoiceChips single options={moments.map((value) => ({ value, label: a(`preview.${value}`) }))} value={[moment]} onChange={([next]) => next && change({ moment: next })} /> : null}
      {/* The card as people get it. A tap on the drawing, the words or the button opens what changes that part. It never ends here. */}
      <AnnouncementCard a={{ ...shown, title: shown.title.trim() || a('titleEmpty'), endsAt: Infinity }} at={at} lang={moment === 'en' ? 'en' : 'de'} onEdit={open} />

      {/* What is not on the card, one row each, in words. */}
      <Section>
        <ListRow
          icon="link"
          title={words.button.trim() ? a('linkOpens', { button: words.button.trim(), name: linkName(words.url, target) }) : a('linkNone')}
          subtitle={target?.gone ? a('linkGone') : undefined}
          accessory="edit"
          onPress={() => open('link')}
        />
        <ListRow icon="time" title={draft.counts ? a('countRow.to', { date: formatStamp(draft.to) }) : a('countRow.none')} accessory="edit" onPress={() => open('count')} />
        <ListRow icon="person" title={whoLine(draft, regions)} subtitle={versionLine(draft)} accessory="edit" onPress={() => open('who')} />
        <ListRow icon="calendar" title={whenLine(b, startsAt, endsAt)} accessory="edit" onPress={() => open('when')} />
        <SwitchRow
          icon="bell"
          label={a('pushRow')}
          hint={
            stored?.pushedAt
              ? a('pushSent', { date: formatStamp(stored.pushedAt) })
              : noAccount
                ? a('pushNoAccount')
                : draft.push && reach !== undefined
                  ? // A push knows no version: it goes to every account of the audience.
                    [a('pushHint', { count: reach }), fields.minVersion || fields.belowVersion ? a('pushAnyVersion') : ''].filter(Boolean).join(' ')
                  : undefined
          }
          value={draft.push && !noAccount}
          onValueChange={(push) => setDraft({ push })}
          disabled={!!stored?.pushedAt || noAccount}
        />
      </Section>
      {draft.push && !noAccount && !stored?.pushedAt && draft.title.trim() ? <PushPreview {...pushText} /> : null}

      {stored ? (
        <DangerButton
          label={a('delete')}
          onPress={() =>
            confirm({
              title: a('deleteConfirm', { name: stored.title }),
              body: t('bin.body'),
              action: a('delete'),
              onConfirm: async () => {
                if (await run(() => remove({ id: stored._id }), (r) => void binned(r))) {
                  allow();
                  done(true);
                }
              },
            })
          }
        />
      ) : null}

      <Submit label={published ? t('common.save') : a('publish')} busy={busy} error={error} disabled={!valid} onPress={published ? () => void commit('published', t('manage.admin.saved')) : () => open('publish')}>
        <Button variant="plain" icon="bell" label={a('testPush')} disabled={busy || !valid} onPress={() => void run(() => test(fields), a('testSent'))} />
        <Button variant="tonal" label={published ? a('unpublish') : a('saveDraft')} disabled={busy || !valid} onPress={() => void commit('draft', published ? a('unpublished') : t('manage.admin.saved'))} />
      </Submit>
    </>
  );
}

/** The first step of a new one: what it is for, or an old one again. */
function Start({ onPick }: { onPick: (seed: { draft: Draft } | { copy: Id<'announcements'> }) => void }) {
  const [now] = useState(() => Date.now());
  const { slug } = useCity();
  const past = useQuery(api.announcements.adminList, {});
  return (
    <>
      <Section title={a('start')}>
        {TEMPLATES.map((tpl) => (
          <ListRow
            key={tpl.key}
            leading={<ArtThumb art={tpl.art} />}
            title={a(`templates.${tpl.key}.title`)}
            subtitle={a(`templates.${tpl.key}.hint`)}
            onPress={() => onPick({ draft: draftFrom(tpl, now, slug, Constants.expoConfig?.version) })}
          />
        ))}
      </Section>
      {past?.length ? (
        <Section title={a('again')}>
          {past.slice(0, 5).map((row) => (
            <ListRow key={row._id} leading={<ArtThumb art={row.art} />} title={row.title} subtitle={stateLine(row, now)} onPress={() => onPick({ copy: row._id })} />
          ))}
        </Section>
      ) : null}
    </>
  );
}

export function AdminAnnouncementPane({ id, swap, done }: PaneProps) {
  const now = useNow();
  const isNew = id === 'new';
  const [seed, setSeed] = useState<{ draft: Draft } | { copy: Id<'announcements'> }>();
  const copied = seed && 'copy' in seed ? seed.copy : undefined;
  const stored = useQuery(api.announcements.adminGet, isNew ? (copied ? { id: copied } : 'skip') : { id: id as Id<'announcements'> });
  if (isNew && !seed) return <Start onPick={setSeed} />;
  if ((!isNew || copied) && stored === undefined) return <ListSkeleton rows={4} thumb={false} />;
  if (isNew) {
    const initial = seed && 'draft' in seed ? seed.draft : stored ? copyOf(stored, now) : undefined;
    return initial ? <Editor key="new" from={stored ?? undefined} initial={initial} now={now} swap={swap} done={done} /> : <Start onPick={setSeed} />;
  }
  if (!stored) return <NotFound back={a('title')} onBack={() => done(true)} />;
  // Mounted once loaded, so the fields start from the stored values; the status in the key resets it after publishing.
  return <Editor key={`${stored._id}:${stored.status}`} stored={stored} initial={draftOf(stored)} now={now} swap={swap} done={done} />;
}

const groupBadge = (s: RowState): BadgeSpec => ({ label: s === 'draft' ? t('manage.shell.draft') : a(`groups.${s}`), tone: s === 'on' ? 'live' : s === 'soon' ? 'default' : 'muted' });
const GROUPS: RowState[] = ['on', 'soon', 'draft', 'over'];

function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const now = useNow();
  const rows = useQuery(api.announcements.adminList, {});
  return (
    <AdminScreen title={a('title')} section="announcements" add={{ label: a('new'), onPress: () => open('new') }} thing={selected ? { kind: 'announcement', id: selected } : undefined} detail={selected ? <AdminAnnouncementPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!rows ? (
        <ListSkeleton rows={4} />
      ) : (
        <ItemList
          filters={GROUPS.map((group) => ({ tag: group, label: a(`groups.${group}`) }))}
          selected={selected}
          empty={<Message icon="calm-blob" title={a('none')} body={a('noneBody')} action={{ label: a('new'), onPress: () => open('new') }} />}
          // What is on now first, then what is planned, the drafts, and the past ones to copy.
          items={GROUPS.flatMap((group) => rows.filter((row) => stateOf(row, now) === group).map((row) => ({ row, group }))).map(({ row, group }) => ({
            key: row._id,
            lead: (small) => <ArtThumb art={row.art} small={small} />,
            title: row.title,
            line: dots(stateLine(row, now), a(`audience.${row.audience}`)),
            when: formatDayDate(row.startsAt),
            at: row.startsAt,
            badge: groupBadge(group),
            tags: [group],
            onPress: () => open(row._id),
          }))}
        />
      )}
    </AdminScreen>
  );
}

/** /manage/admin/announcements (+ /<id|new>): the announcements and their builder (docs/tech/ANNOUNCEMENTS.md). */
export function AdminAnnouncements({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="announcements" kind="announcement" title={a(selected === 'new' ? 'new' : 'edit')} pane={AdminAnnouncementPane} list={<List initial={selected} />} />;
}
