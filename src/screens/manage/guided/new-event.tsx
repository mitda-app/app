// A new event as three questions and a look (owner, 2026-12-29): what, when, how much, "So sehen es deine Gäste". The
// long form stays one tap away and is where everything else is added later (../content/event.tsx).
import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, Field, FormScreen, MoneyField, Section, useLeaveGuard } from '@/components/form';
import { EventPreview } from '@/components/preview';
import type { icons } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatDay, formatDayMonth } from '@/utils/format';
import { DAY, fromYmd, startOfDay } from '@/utils/manage-dates';
import { EVENT_PRESETS } from '@/utils/presets';

import { detailArgs, detailsOf, outcomeOf, PlaceChips, type Details, type Places } from '../content/shared';
import { Page, useWide } from '../page';
import { End, Question } from './flow';
import { firstStart } from './model';
import { Tasks, type Task } from './tasks';

const e = (key: string) => t(`manage.guided.event.${key}`);
/** Each kind's picture and its usual hour, a start to change. Its categories and age: `EVENT_PRESETS`. */
const KINDS: { key: string; icon: keyof typeof icons; family: Task['family']; at: string }[] = [
  { key: 'quiz', icon: 'catQuiz', family: 'yellow', at: '20:00' },
  { key: 'concert', icon: 'catMusic', family: 'blue', at: '20:00' },
  { key: 'party', icon: 'catParty', family: 'violet', at: '22:00' },
  { key: 'sport', icon: 'catSport', family: 'green', at: '18:00' },
  { key: 'games', icon: 'catGames', family: 'orange', at: '19:00' },
  { key: 'comedy', icon: 'catComedy', family: 'pink', at: '20:00' },
  { key: 'film', icon: 'catFilm', family: 'blue', at: '20:00' },
  { key: 'market', icon: 'catMarket', family: 'green', at: '10:00' },
];
const FEES = [0, 300, 500, 1000];
const STEPS = 3;
type Fee = 'unknown' | 'other' | number;

/** `date` ('YYYY-MM-DD'): the day tapped in the week. */
export function NewEvent({ org, places, date }: { org: string; places: Places; date?: string }) {
  const router = useRouter();
  const wide = useWide();
  const createEvent = useMutation(api.manage.createEvent);
  const { busy, error, setError, run, fail } = useRun();
  const [now] = useState(Date.now);
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Details>(() => detailsOf(undefined, places));
  const set = (patch: Partial<Details>) => setD((prev) => ({ ...prev, ...patch }));
  const [day, setDay] = useState(() => (date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? fromYmd(date) : startOfDay(now)));
  const [startsAt, setStartsAt] = useState(() => firstStart('20:00', day, now));
  const [fee, setFee] = useState<Fee>();
  const [made, setMade] = useState<{ id: string; pending: boolean }>();
  const allowLeave = useLeaveGuard(step > 0 && !made);
  const go = (next: number) => {
    setError(undefined);
    setStep(next);
  };
  const back = { label: t('manage.guided.back'), onPress: () => go(step - 1) };
  const title = e('title');

  if (made) return <End org={org} kind="event" id={made.id} title={d.title.trim()} pending={made.pending} />;

  if (step === 0) {
    const pick = ({ key, at }: (typeof KINDS)[number]) => {
      const p = EVENT_PRESETS[key];
      set({ title: t(`manage.content.eventPreset.${key}`), categories: [...p.categories], ageMin: p.ageMin, setting: p.setting ?? 'indoor', isFree: !!p.isFree });
      setFee(p.isFree ? 0 : undefined);
      setStartsAt(firstStart(at, day, now));
      go(1);
    };
    const form = `/manage/${org}/event/new?form=1${date ? `&date=${date}` : ''}` as Href;
    return (
      <Page title={title}>
        <Question at={1} of={STEPS} title={e('what')} hint={e('whatHint')} />
        <Tasks tasks={KINDS.map((k) => ({ ...k, label: t(`manage.content.eventPreset.${k.key}`), onPress: () => pick(k) }))} />
        <Button variant="tonal" label={e('other')} onPress={() => router.replace(form)} />
      </Page>
    );
  }

  if (step === 1) {
    const days = Array.from({ length: 7 }, (_, i) => startOfDay(startOfDay(now) + i * DAY + DAY / 2)); // noon first: a day of 23 or 25 hours stays one day
    const name = (ms: number, i: number) => (i === 0 ? e('today') : i === 1 ? e('tomorrow') : `${formatDay(ms)} ${formatDayMonth(ms)}`);
    return (
      <FormScreen title={title} submitLabel={t('manage.guided.next')} secondary={back} error={error} onSubmit={() => (startsAt < now ? fail(e('past')) : go(2))}>
        <Question at={2} of={STEPS} title={e('when')} />
        <Section title={e('day')}>
          <ChoiceChips
            single
            options={days.map((value, i) => ({ value, label: name(value, i) }))}
            value={[startOfDay(startsAt)]}
            onChange={([next]) => {
              const time = new Date(startsAt);
              setDay(next);
              setStartsAt(new Date(next).setHours(time.getHours(), time.getMinutes(), 0, 0));
            }}
          />
        </Section>
        <Section>
          <DateTimeField label={e('start')} mode="datetime" value={startsAt} onChange={setStartsAt} />
        </Section>
      </FormScreen>
    );
  }

  const isFree = fee === 0;
  if (step === 2) {
    return (
      <FormScreen title={title} submitLabel={t('manage.guided.next')} secondary={back} error={error} onSubmit={() => (fee === undefined || (fee === 'other' && d.priceMin === undefined) ? fail(e('pickFee')) : go(3))}>
        <Question at={3} of={STEPS} title={e('fee')} hint={e('feeHint')} />
        <Section>
          <ChoiceChips<Fee>
            single
            options={[...FEES.map((value) => ({ value: value as Fee, label: value ? `${value / 100} €` : e('free') })), { value: 'other', label: e('price') }, { value: 'unknown', label: e('unknown') }]}
            value={fee === undefined ? [] : [fee]}
            onChange={([next]) => {
              setFee(next);
              const cents = typeof next === 'number' && next > 0 ? next : undefined;
              set({ isFree: next === 0, priceMin: cents, priceMax: cents });
              // An answer is a step; only a price of their own is still to be typed.
              if (next !== 'other') go(3);
            }}
          />
          {fee === 'other' ? <MoneyField label={e('amount')} cents={d.priceMin} onChange={(cents) => set({ priceMin: cents, priceMax: cents })} /> : null}
        </Section>
      </FormScreen>
    );
  }

  const submit = () => {
    if (!d.title.trim()) return fail(e('noName'));
    if (startsAt < now) return fail(e('past'));
    void run(
      () => createEvent({ organizerId: org, ...detailArgs({ ...d, isFree }), startsAt }),
      (r) => {
        allowLeave();
        setMade({ id: r.eventId, pending: outcomeOf(r) === 'pending' });
      },
    );
  };
  const preview = (
    <EventPreview title={d.title.trim() || t('manage.content.previewTitle')} startsAt={startsAt} placeName={places.find((p) => p._id === d.placeId)?.name} image={null} noImage={false} categories={d.categories} isFree={isFree} priceMin={d.priceMin} priceMax={d.priceMax} ageMin={d.ageMin} description={d.description} />
  );
  return (
    <FormScreen
      title={title}
      submitLabel={e('submit')}
      secondary={back}
      busy={busy}
      error={error}
      onSubmit={submit}
      // Beside the form at the desk; on a phone right under the question.
      aside={wide ? preview : undefined}>
      <Question title={e('look')} hint={e('foot')} />
      {wide ? null : preview}
      <Section>
        <Field label={e('name')} value={d.title} onChangeText={(next) => set({ title: next })} maxLength={120} />
        <Field label={e('about')} value={d.description} onChangeText={(description) => set({ description })} placeholder={e('aboutPlaceholder')} multiline maxLength={500} />
      </Section>
      {places.length > 1 ? <PlaceChips places={places} value={d.placeId} onChange={(placeId) => set({ placeId })} /> : null}
    </FormScreen>
  );
}
