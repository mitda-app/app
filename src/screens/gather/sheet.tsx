import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { GATHER_CATEGORIES, PUBLISH_LEAD_MS, type GatherCategory } from '@convex/lib/gathering';
import { atOn, daysAhead, defaultAt } from '@convex/lib/plan';
import { CITY_TZ, HOUR, wallClock } from '@convex/lib/time';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { DayStrip } from '@/components/day-strip';
import { DateTimeField, Field, ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { control, markSize, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { firstName, useMe } from '@/hooks/use-me';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { AddressField } from '@/screens/manage/address-field';
import { PlanThumb } from '@/screens/plans/items';
import { NextSteps, Track } from '@/screens/plans/sheet';
import { queryClock } from '@/utils/clock';
import { formatDay, formatDayDate, formatTime } from '@/utils/format';
import { guestToken, rememberGathering, saveName, savedName } from '@/utils/guest';
import { errorCode, errorKey } from '@/utils/manage-error';
import { learn, useTip } from '@/utils/tips';

type Where = { kind: 'place'; placeId: string; name: string } | { kind: 'spot'; label: string } | { kind: 'home'; address: string };
type Step = 'what' | 'when' | 'where' | 'main';
const TYPING_PAUSE = 250; // ms after the last key before the place search runs, as on Suche

/** The backend's reason in the invitation's own words (`gather.error`); anything else gets the generic line. */
export const gatherError = (e: unknown) => t(`gather.error.${errorKey(errorCode(e))}`, { defaultValue: t('gather.error.generic') });

const label = (c: GatherCategory) => t(`category.${c}`);
const words = (c: GatherCategory) => t(`gather.words.${c}`);
/** The categories a text finds, by their name and the words people type for them; nothing found = all of them. */
export function findCategories(text: string) {
  const q = text.trim().toLowerCase();
  const hits = GATHER_CATEGORIES.filter((c) => !q || `${label(c)} ${words(c)}`.toLowerCase().includes(q));
  return hits.length ? hits : [...GATHER_CATEGORIES];
}
/** Categories on the first question at once: more and the sheet outgrows a small phone (the plan sheet's `ROWS`). */
const SHOWN = 4;
/** How far the way's line has come at each question; "Deine Einladung" stands where "Dein Plan" does. */
const PROGRESS = { what: 0.18, when: 0.36, where: 0.54, main: 0.72 } as const;
/** A category's picture as a small square: its brand art, as a plan's pick without a photo. */
export const CategoryThumb = ({ category, size = control.md }: { category: string; size?: number }) => <PlanThumb item={{ id: category, kind: 'event', image: null, categories: [category] }} size={size} />;

const whereTitle = (w: Where) => (w.kind === 'place' ? w.name : w.kind === 'spot' ? w.label : t('gather.where.atHome'));
const whereValid = (w: Where | null): w is Where => !!w && (w.kind === 'place' ? !!w.placeId : w.kind === 'spot' ? w.label.trim().length >= 2 : w.address.trim().length >= 5);
const whereArg = (w: Where) => (w.kind === 'place' ? { kind: 'place' as const, placeId: w.placeId as Id<'places'> } : w.kind === 'spot' ? { kind: 'spot' as const, label: w.label } : { kind: 'home' as const, address: w.address });

/**
 * `/gather`: the one sheet an invitation is made in (docs/tech/INVITATIONS.md; mock-up einladungen-2.html), built from
 * the plan sheet's parts. Three short questions fill it (what, when, where), then "Deine Einladung" stands there like
 * "Dein Plan": the way to the evening, the answers as rows that lead back into their question, one action. After
 * "Leute einladen" the same sheet turns into its sharing.
 * The way (`Track`) stands at the top from the first question on and its line runs on with every answer.
 * `?place=<id>&placeName=<name>`: started on a Place's page, so "where" is answered.
 * `?edit=<token>&step=what|when|where`: the host changes one answer of an invitation that exists; "Fertig" saves and closes.
 * Nothing here asks about showing it in the app (owner, 2026-12-15): that is its own request on the finished page (./publish.tsx).
 */
export function GatherSheet() {
  const params = useLocalSearchParams<{ place?: string; placeName?: string; edit?: string; step?: string }>();
  const router = useRouter();
  const back = useGoBack();
  const shareLink = useShareLink();
  const me = useMe();
  const region = useCity();
  const tz = region.city?.timezone ?? CITY_TZ;
  const [device] = useState(guestToken);
  const [now] = useState(Date.now);
  const firstTime = useTip('gatherNext');
  const { run, busy, error } = useRun(gatherError);
  const create = useMutation(api.gatherings.create);
  const update = useMutation(api.gatherings.update);

  // Changing one answer of an invitation that exists: its values, once, as the sheet's start.
  const editing = params.edit;
  const existing = useQuery(api.gatherings.get, editing ? { token: editing, guestToken: device } : 'skip');
  const fromPlace: Where | null = params.place ? { kind: 'place', placeId: params.place, name: params.placeName ?? '' } : null;

  const [step, setStep] = useState<Step>(editing && (params.step === 'when' || params.step === 'where') ? params.step : 'what');
  const [text, setText] = useState('');
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState<GatherCategory>();
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState(() => defaultAt(now, tz));
  const [where, setWhere] = useState<Where | null>(fromPlace);
  const [search, setSearch] = useState('');
  const [token, setToken] = useState<string>();
  const [from, setFrom] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  if (existing && !loaded) {
    setLoaded(true);
    setText(existing.title);
    setTitle(existing.title);
    setStartsAt(existing.startsAt);
    const w = existing.where;
    setWhere(w.kind === 'place' ? { kind: 'place', placeId: w.placeId, name: w.name ?? '' } : w.kind === 'spot' ? { kind: 'spot', label: w.label } : { kind: 'home', address: w.address ?? '' });
  }

  // Asked once typing pauses, not per key; the last answer stays while the next one loads, so the rows don't blink.
  const [asked, setAsked] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setAsked(search.trim()), TYPING_PAUSE);
    return () => clearTimeout(id);
  }, [search]);
  const searching = step === 'where' && where?.kind === 'place' && asked.length >= 2;
  const found = useKept(useQuery(api.search.find, searching ? { citySlug: region.slug, now: queryClock(now, HOUR), text: asked } : 'skip'), searching);

  // Once "Deine Einladung" was reached, a question that is answered again leads straight back to it.
  const [seen, setSeen] = useState(false);
  const go = (next: Step) => {
    if (seen || next === 'main') setSeen(true);
    setStep(seen ? 'main' : next);
  };

  /** Edit: one change, saved, and the sheet is done. */
  const save = (change: Omit<Parameters<typeof update>[0], 'token' | 'guestToken'>) =>
    run(() => update({ token: editing!, guestToken: device, ...change }), t('gather.saved')).then((ok) => {
      if (ok) back();
    });

  const pick = (c: GatherCategory) => {
    const name = text.trim() || words(c).split(',')[0];
    if (editing) return void save({ title: name, category: c });
    setCategory(c);
    setTitle(name);
    go('when');
  };
  // Nothing that has passed: the earliest start is the next five-minute mark after now.
  const FIVE_MIN = HOUR / 12;
  const earliest = Math.ceil((now + 1) / FIVE_MIN) * FIVE_MIN;
  const startAt = (dayIndex: number, h: number, min: number) => setStartsAt(Math.max(atOn(now, tz, dayIndex, h, min), earliest));
  const afterWhen = () => (editing ? void save({ startsAt }) : go(whereValid(where) ? 'main' : 'where'));
  const afterWhere = () => (whereValid(where) ? (editing ? void save({ where: whereArg(where) }) : go('main')) : undefined);

  const invite = async () => {
    if (!category || !whereValid(where)) return;
    const name = savedName() || undefined;
    let made: string | undefined;
    const ok = await run(async () => {
      made = await create({ citySlug: region.slug, title, category, startsAt, where: whereArg(where), guestToken: device, name });
    });
    if (!ok || !made) return;
    rememberGathering(made);
    learn('gather');
    learn('gatherNext');
    setToken(made);
  };
  // "Von wem kommt die Einladung?": asked only when neither the device nor the account knows a name.
  const nameKnown = !!savedName() || !!firstName(me?.name);
  const saveFrom = () => {
    const name = from?.trim();
    if (!name || !token) return;
    saveName(name);
    void run(() => update({ token, guestToken: device, name }));
  };

  const column = { gap: space.lg } as const;
  const actions = { gap: space.sm } as const;
  const thumb = category ? <CategoryThumb category={category} /> : undefined;
  const whenText = `${formatDayDate(startsAt)} · ${formatTime(startsAt)}`;

  // Made: the sheet shows its sharing from here on, the same moment as "Dein Plan steht.".
  if (token) {
    return (
      <Sheet
        kind="moment"
        hero={<BrandMark kind="symbol" size={markSize.sm} />}
        title={t('gather.made')}
        status={{ text: error, error: true }}
        actions={
          <View style={actions}>
            <Button icon="share" label={t('gather.shareLink')} onPress={() => void shareLink(`/g/${token}`, t('gather.shareTitle', { title }))} />
            <Button variant="tonal" label={t('gather.open')} onPress={() => router.replace(`/g/${token}` as Href)} />
          </View>
        }>
        <View style={column}>
          <Section>
            <ListRow leading={thumb} title={title} titleLines={2} meta={whenText} subtitle={where ? whereTitle(where) : undefined} accessory={null} />
          </Section>
          {/* The one moment the wider offer fits: the invitation stands. It leaves this sheet for the request's own (./publish.tsx). */}
          <Section tiles>
            {startsAt - now >= PUBLISH_LEAD_MS ? (
              <ListRow key="ask" icon="eye" title={t('gather.ask.entry')} subtitle={t('gather.ask.entryBody')} onPress={() => router.replace(`/gather-publish?token=${token}` as Href)} />
            ) : (
              // Sooner than we can look at it: said here too, so the offer is known for the next one.
              <ListRow key="late" icon="eyeOff" title={t('gather.ask.late')} subtitle={t('gather.ask.lateBody')} accessory={null} />
            )}
          </Section>
          {nameKnown && from === undefined ? null : (
            <Appear>
              <Section>
                <Field label={t('share.from')} value={from ?? ''} onChangeText={setFrom} onDone={saveFrom} placeholder={t('vote.namePlaceholder')} autoCapitalize="words" maxLength={30} />
              </Section>
            </Appear>
          )}
        </View>
      </Sheet>
    );
  }

  const days = Array.from({ length: 7 }, (_, i) => ({ value: String(i), label: i === 0 ? t('feed.range.tonight') : i === 1 ? t('feed.range.tomorrow') : formatDay(atOn(now, tz, i, 12)) }));
  const day = Math.min(6, Math.max(0, daysAhead(startsAt, now, tz)));
  const clock = wallClock(startsAt, tz);
  const first = wallClock(earliest, tz);
  const hits = findCategories(text);
  // "Andere zeigen" turns the list on by one page and starts over after the last.
  const from0 = (page * SHOWN) % hits.length;
  const kindRow = (kind: Where['kind'], icon: 'store' | 'skyClear' | 'home', make: () => Where) => (
    <ListRow
      key={kind}
      icon={icon}
      title={t(`gather.where.${kind}`)}
      subtitle={t(`gather.where.${kind}Hint`)}
      accessibilityLabel={`${t(`gather.where.${kind}`)}: ${t(`gather.where.${kind}Hint`)}`}
      accessibilityRole="checkbox"
      selected={where?.kind === kind}
      accessory={where?.kind === kind ? 'check' : null}
      onPress={() => setWhere(where?.kind === kind ? null : make())}
    />
  );

  const body = {
    what: {
      title: t('gather.what.title'),
      footnote: undefined,
      actions: undefined,
      children: (
        <View style={column}>
          <Section>
            <Field
              label={t('gather.what.label')}
              value={text}
              onChangeText={(v) => {
                setText(v);
                setPage(0);
              }}
              placeholder={t('gather.what.placeholder')} autoCapitalize="sentences" maxLength={60} />
          </Section>
          <Section>
            {hits.slice(from0, from0 + SHOWN).map((c) => (
              <ListRow key={c} leading={<CategoryThumb category={c} />} title={label(c)} subtitle={words(c)} titleLines={1} accessibilityLabel={`${label(c)}: ${words(c)}`} onPress={() => pick(c)} />
            ))}
          </Section>
          {hits.length > SHOWN ? <Button variant="plain" label={t('gather.what.more')} onPress={() => setPage(page + 1)} /> : null}
        </View>
      ),
    },
    when: {
      title: t('gather.when.title'),
      footnote: undefined,
      actions: <Button label={t(editing ? 'gather.done' : 'gather.next')} busy={busy} onPress={afterWhen} />,
      children: (
        <Section>
          {/* The strip pads its days itself; this is the row's inset from the card's edge. */}
          <View style={{ padding: space.sm }}>
            <DayStrip options={days} value={String(day)} onChange={(d) => startAt(Number(d), clock.h, clock.min)} label={t('gather.when.day')} />
          </View>
          <DateTimeField
            mode="time"
            label={t('gather.when.time')}
            // The field speaks device time, the invitation city time: hand it the city's hour and minute, and read them back the same way.
            value={new Date(now).setHours(clock.h, clock.min, 0, 0)}
            onChange={(ms) => startAt(day, new Date(ms).getHours(), new Date(ms).getMinutes())}
            min={day === 0 ? new Date(now).setHours(first.h, first.min, 0, 0) : undefined}
          />
        </Section>
      ),
    },
    where: {
      title: t('gather.where.title'),
      // The one line of small print that stays: who reads a home's address.
      footnote: where?.kind === 'home' ? t('gather.where.addressFine') : undefined,
      actions: <Button label={t(editing ? 'gather.done' : 'gather.next')} busy={busy} disabled={!whereValid(where)} onPress={afterWhere} />,
      children: (
        <View style={column}>
          {/* Picked: only that kind stays (a tap brings the three back), so the field and what it finds have the sheet's room. */}
          <Section tiles>
            {!where || where.kind === 'place' ? kindRow('place', 'store', () => ({ kind: 'place', placeId: '', name: '' })) : null}
            {!where || where.kind === 'spot' ? kindRow('spot', 'skyClear', () => ({ kind: 'spot', label: '' })) : null}
            {!where || where.kind === 'home' ? kindRow('home', 'home', () => ({ kind: 'home', address: '' })) : null}
          </Section>
          {where?.kind === 'place' ? (
            <Appear key="place">
              <Section tiles footer={found && found.places.length === 0 ? t('gather.where.placeNone') : undefined}>
                {where.placeId ? (
                  <ListRow key="picked" icon="place" title={where.name} accessory="check" selected onPress={() => setWhere({ kind: 'place', placeId: '', name: '' })} />
                ) : (
                  <Field key="search" label={t('gather.where.placeSearch')} value={search} onChangeText={setSearch} placeholder={t('search.placeholder')} autoCapitalize="words" maxLength={60} />
                )}
                {where.placeId
                  ? null
                  : (found?.places ?? []).slice(0, 4).map((p) => <ListRow key={p._id} icon="place" title={p.name} titleLines={1} accessory={null} onPress={() => setWhere({ kind: 'place', placeId: p._id, name: p.name })} />)}
              </Section>
            </Appear>
          ) : where?.kind === 'spot' ? (
            <Appear key="spot">
              <Section>
                <Field label={t('gather.where.spotLabel')} value={where.label} onChangeText={(v) => setWhere({ kind: 'spot', label: v })} placeholder={t('gather.where.spotPlaceholder')} maxLength={80} />
              </Section>
            </Appear>
          ) : where?.kind === 'home' ? (
            <Appear key="home">
              <Section>
                <AddressField label={t('gather.where.address')} value={where.address} onChangeText={(v) => setWhere({ kind: 'home', address: v })} placeholder={t('gather.where.addressPlaceholder')} maxLength={120} />
              </Section>
            </Appear>
          ) : null}
        </View>
      ),
    },
    main: {
      title: t('gather.yours'),
      footnote: undefined,
      actions: (
        <View style={actions}>
          <Button icon="share" label={t('gather.invite')} busy={busy} onPress={invite} />
          {firstTime ? (
            <Appear>
              <NextSteps lines={[t('gather.nextSteps.send'), t('gather.nextSteps.answer'), t(where?.kind === 'home' ? 'gather.nextSteps.seeHome' : 'gather.nextSteps.see')]} />
            </Appear>
          ) : null}
          <Button variant="plain" tone="destructive" label={t('gather.discard')} onPress={back} />
        </View>
      ),
      children: (
        <View style={column}>
          <Section tiles>
            <ListRow key="what" leading={thumb} title={title} titleLines={2} subtitle={category ? label(category) : undefined} onPress={() => setStep('what')} />
            <ListRow key="when" icon="calendar" title={whenText} onPress={() => setStep('when')} />
            {where ? <ListRow key="where" icon={where.kind === 'home' ? 'home' : where.kind === 'spot' ? 'where' : 'place'} title={whereTitle(where)} subtitle={where.kind === 'home' ? t('gather.where.private') : undefined} titleLines={2} onPress={() => setStep('where')} /> : null}
          </Section>
          {/* Asked for: we look first. At a home the warning stands there too, as a yes opens the address to anyone. */}
        </View>
      ),
    },
  }[step];

  const before: Step | undefined = step === 'main' ? (fromPlace ? 'when' : 'where') : seen ? 'main' : step === 'where' ? 'when' : step === 'when' ? 'what' : undefined;
  return (
    <Sheet
      title={body.title}
      // The status line keeps its room only where an action can fail: a step without one has no gap under it.
      status={body.actions || error ? { text: error, error: true } : undefined}
      footnote={body.footnote}
      // One change of an invitation that exists has no step before it; a question opened from "Deine Einladung" leads back there.
      onBack={editing || !before ? undefined : () => setStep(before)}
      actions={body.actions ? <Swap id={step}>{body.actions}</Swap> : undefined}>
      {/* One change of an invitation that exists is no way to walk: no track then. */}
      {editing ? null : <Track deal={false} steps={[t('gather.step.done'), t('gather.step.ask'), t('gather.step.set')]} progress={PROGRESS[step]} />}
      <Swap id={step}>{body.children}</Swap>
    </Sheet>
  );
}
