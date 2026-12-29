// A new deal as one sentence (owner, 2026-12-29): "Ab 4 Leuten gibt's 1 Runde Shots aufs Haus, Do., Fr. ab 18 Uhr." Each
// marked word opens its choices under the sentence. Everything else has the usual answer; the long form changes it later.
import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { guessAgeMin } from '@convex/lib/alcohol';
import { Button } from '@/components/button';
import { ChoiceChips, Field, FormScreen, Section, useLeaveGuard } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { DealPreview } from '@/components/preview';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget, useBrand } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatWeekdays } from '@/utils/format';
import { DEAL_PRESETS, type Alcohol } from '@/utils/presets';

import { outcomeOf, PlaceChips, WEEKDAYS, type Places } from '../content/shared';
import { useWide } from '../page';
import { End, Question } from './flow';

const d = (key: string, options?: Record<string, unknown>) => t(`manage.guided.deal.${key}`, options);
const words = (preset: string, field: string) => t(`manage.content.preset.${preset}.${field}`);
const SIZES = [2, 3, 4, 5, 6, 8, 10];
// The templates that are one step with one perk; the group size they come with is a start to change.
const PERKS = ['snack', 'shots', 'pitcher', 'entry', 'stairs'] as const;
const HOURS = [17, 18, 19, 20, 21, 22];
const OWN = 'own';
const SLOTS = ['size', 'perk', 'days', 'time'] as const;
type Slot = (typeof SLOTS)[number];

/** The sentence with its words to tap. It wraps word by word like a text; a screen reader hears the choices only, each with its question. */
function Sentence({ values, open, onOpen }: { values: Record<Slot, string>; open: Slot; onOpen: (slot: Slot) => void }) {
  const brand = useBrand();
  // The text of the language says where each word stands: "Ab %{size} Leuten gibt's …".
  const parts = d('say', Object.fromEntries(SLOTS.map((s) => [s, `|${s}|`]))).split(/\|(\w+)\||\s+/).filter(Boolean);
  const mark = (part: string | undefined) => (part && /^[.,]$/.test(part) ? part : '');
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: space.xs }}>
      {parts.map((part, i) => {
        if (mark(part)) return null; // drawn with the word before it, so it never starts a line
        const slot = SLOTS.find((s) => s === part);
        if (!slot) {
          return (
            <ThemedText key={i} variant="displaySmall" aria-hidden importantForAccessibility="no">
              {part}
            </ThemedText>
          );
        }
        const on = slot === open;
        return (
          <View key={slot} style={{ flexDirection: 'row', alignItems: 'flex-end', maxWidth: '100%' }}>
          <Touchable
            accessibilityRole="button"
            accessibilityState={{ expanded: on }}
            accessibilityLabel={`${d(`ask.${slot}`)} ${values[slot]}`}
            onPress={() => onOpen(slot)}
            style={{ flexShrink: 1, minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: on ? brand.deal : colors.fill }}>
            <ThemedText variant="displaySmall" style={on ? { color: brand.onDeal } : undefined}>
              {values[slot]}
            </ThemedText>
          </Touchable>
          <ThemedText variant="displaySmall" aria-hidden importantForAccessibility="no" style={{ paddingBottom: space.xs }}>
            {mark(parts[i + 1])}
          </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

export function NewDeal({ org, places }: { org: string; places: Places }) {
  const router = useRouter();
  const wide = useWide();
  const createDeal = useMutation(api.manage.createDeal);
  const { busy, error, run, fail } = useRun();
  const [placeId, setPlaceId] = useState<string | undefined>(places.length === 1 ? places[0]._id : undefined);
  const [open, setOpen] = useState<Slot>('perk');
  const [size, setSize] = useState(4);
  const [perk, setPerk] = useState<(typeof PERKS)[number] | typeof OWN>('snack');
  const [own, setOwn] = useState('');
  const [days, setDays] = useState<number[]>([]);
  const [hour, setHour] = useState(18); // 0: the whole evening
  const [answer, setAnswer] = useState<Alcohol>();
  const [made, setMade] = useState<{ id: string; pending: boolean }>();
  const preset = DEAL_PRESETS.find((x) => x.key === perk);
  const text = perk === OWN ? own.trim() : words(perk, 'perk1');
  const title = perk === OWN ? own.trim().slice(0, 80) : words(perk, 'title');
  // A template knows whether there is alcohol in it; anything else is asked, with the text's own hint as the start.
  const sounds = perk === OWN ? guessAgeMin(text) : undefined;
  const asks = perk === OWN || preset?.alcohol === undefined;
  const alcohol = asks ? (answer ?? sounds) : preset?.alcohol;
  const allowLeave = useLeaveGuard(!made && (perk !== 'snack' || size !== 4 || days.length > 0 || hour !== 18));

  if (made) return <End org={org} kind="deal" id={made.id} title={title} pending={made.pending} />;

  const values: Record<Slot, string> = {
    size: String(size),
    perk: text || d('pick'),
    days: days.length === 0 || days.length === 7 ? d('everyDay') : formatWeekdays(days),
    time: hour ? d('from', { hour }) : d('allDay'),
  };
  const submit = () => {
    if (!placeId) return fail(t('manage.error.noPlace'));
    if (text.length < 2) {
      setOpen('perk');
      return fail(t('manage.content.perkMissing'));
    }
    if (alcohol === undefined) return fail(t('manage.content.alcoholMissing'));
    // The same alcohol-free variant a template brings in the long form.
    const free = !!preset?.free;
    const send = (ageSure?: true) =>
      void run(
        () =>
          createDeal({
            organizerId: org,
            placeId,
            title,
            validWeekdays: days.length === 7 ? [] : days,
            validFromTime: hour ? `${hour}:00` : undefined,
            perGuest: { count: 1, period: 'day' },
            rules: [],
            ageMin: alcohol || undefined,
            titleAlcoholFree: free ? words(perk, 'titleFree') : undefined,
            tiers: [{ minGroupSize: size, perk: text, ...(free && { perkAlcoholFree: words(perk, 'perkFree') }) }],
            ageSure,
          }),
        (r) => {
          allowLeave();
          setMade({ id: r.dealId, pending: outcomeOf(r) === 'pending' });
        },
      );
    // The text says more than the answer ("1 Runde Shots", "Kein Alkohol"): asked, as in the long form.
    if (sounds === undefined || alcohol >= sounds) return send();
    confirm({
      title: t('manage.content.alcoholSure.title'),
      body: t('manage.content.alcoholSure.body', { age: sounds, picked: t(`manage.content.alcohol.${alcohol}`) }),
      action: t('manage.content.alcoholSure.yes'),
      destructive: false,
      onConfirm: () => send(true),
    });
  };

  const choices = {
    size: () => <ChoiceChips single options={SIZES.map((value) => ({ value, label: String(value) }))} value={[size]} onChange={([next]) => setSize(next)} />,
    perk: () => (
      <ChoiceChips
        single
        options={[...PERKS.map((value) => ({ value, label: words(value, 'perk1') })), { value: OWN, label: d('other') }]}
        value={[perk]}
        onChange={([next]) => {
          setPerk(next as typeof perk);
          setAnswer(undefined);
        }}
      />
    ),
    days: () => <ChoiceChips options={WEEKDAYS} value={days} onChange={setDays} />,
    time: () => <ChoiceChips single options={[...HOURS.map((value) => ({ value, label: d('from', { hour: value }) })), { value: 0, label: d('allDay') }]} value={[hour]} onChange={([next]) => setHour(next)} />,
  };
  const preview = <DealPreview title={title || t('manage.content.previewTitle')} tiers={[{ minGroupSize: size, perk: text || t('manage.content.perkPlaceholder') }]} />;
  return (
    <FormScreen
      title={d('title')}
      submitLabel={d('submit')}
      busy={busy}
      error={error}
      onSubmit={submit}
      // Beside the sentence at the desk; on a phone the question comes first and the picture last.
      aside={wide ? preview : undefined}
      asideTitle={wide ? t('manage.guided.event.look') : undefined}>
      <Question title={d('what')} hint={d('hint')} />
      <Sentence values={values} open={open} onOpen={setOpen} />
      <Swap id={open}>
        <Section title={d(`ask.${open}`)}>
          {choices[open]()}
          {open === 'perk' && perk === OWN ? <Field label={d('own')} value={own} onChangeText={setOwn} placeholder={d('ownPlaceholder')} maxLength={120} /> : null}
        </Section>
        {open === 'days' && days.length > 0 ? <Button variant="plain" label={d('everyDay')} onPress={() => setDays([])} style={{ alignSelf: 'flex-start' }} /> : null}
      </Swap>
      {asks ? (
        <Appear>
          <Section title={t('manage.content.alcoholQuestion')}>
            <ChoiceChips single options={([0, 16, 18] as const).map((value) => ({ value, label: t(`manage.content.alcohol.${value}`) }))} value={alcohol === undefined ? [] : [alcohol]} onChange={([next]) => setAnswer(next)} />
          </Section>
        </Appear>
      ) : null}
      {places.length > 1 ? <PlaceChips places={places} value={placeId} onChange={setPlaceId} /> : null}
      {wide ? null : preview}
      <ThemedText variant="subhead" tone="secondaryLabel">
        {d('foot')}
      </ThemedText>
      {/* Several steps, limits, a last day: the long form. */}
      <Button variant="plain" label={d('form')} onPress={() => router.replace(`/manage/${org}/deal/new?form=1` as Href)} style={{ alignSelf: 'flex-start' }} />
    </FormScreen>
  );
}
