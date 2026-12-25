import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { DealMark } from '@/components/deal-box';
import { ChoiceChips, DateTimeField, Field, FormScreen, ListRow, MoneyField, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { DealPreview } from '@/components/preview';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { formatDate, weekdayName } from '@/utils/format';
import { endOfDay, fromHHMM, isoWeekday, nightDay, startOfDay, toHHMM } from '@/utils/manage-dates';

import { useRowAction } from '../admin/actions';
import { nightsText } from '../campaign-join';
import { AddRow, InfoCard, Page, PageState } from '../page';
import { TipRow, tipHref } from '../suggest/tip';
import { guessAgeMin } from '@convex/lib/alcohol';
import { tierProblems } from './program';
import { Danger, outcomeOf, PickOne, PlaceChips, PublishLater, ReviewNotice, savedText, useDirty, usePlaces, WEEKDAYS, type Places } from './shared';

type DealData = NonNullable<FunctionReturnType<typeof api.manage.deal>>;
type Alcohol = 0 | 16 | 18;
type Tier = { key: number; size: number; perk: string; perkFree: string; condition: string; price: number | undefined; regularPrice: number | undefined };
type Rule = DealData['rules'][number];

const MAX_TIERS = 6; // convex/lib/manage.ts checkDeal
const SIZES = [2, 3, 4, 5, 6, 8, 10, 12];
// 0 = no alcohol (sent as no ageMin), 16 = beer, wine, sparkling wine, 18 = spirits: docs/tech/AGE.md.
const ALCOHOL = ([0, 16, 18] as const).map((value) => ({ value, label: t(`manage.content.alcohol.${value}`) }));
// Starter templates: the texts live in i18n (`manage.content.preset.<key>`), one perk per group size.
// `alcohol` unset = the venue answers the question (the keyword guess preselects). `free` = comes with an alcohol-free variant.
const PRESETS: readonly { key: string; sizes: number[]; alcohol?: Alcohol; weekdays?: number[]; free?: boolean }[] = [
  // First the two that fit any place, then the ones for bars.
  { key: 'stairs', sizes: [4, 8] },
  { key: 'entry', sizes: [4], alcohol: 0 },
  { key: 'shots', sizes: [4], alcohol: 18, free: true },
  { key: 'pitcher', sizes: [6], alcohol: 16, free: true },
  { key: 'tuesday', sizes: [4], weekdays: [2] },
  { key: 'snack', sizes: [5], alcohol: 0 },
  { key: 'sekt', sizes: [8], alcohol: 16, free: true },
];
// Perks to tap instead of typing (a new deal only): the chip's text becomes the perk, and stays editable.
const PERK_CHIPS = (['percent', 'twoForOne', 'entry', 'drink', 'shots', 'snack'] as const).map((key) => {
  const label = t(`manage.content.perkExample.${key}`);
  return { value: label, label };
});
const bySize = (a: Tier, b: Tier) => a.size - b.size;
const RULES: Rule[] = ['perTable', 'notCombinable', 'reservation', 'dineIn'];
const GUEST_PERIODS = (['day', 'week', 'month', 'ever'] as const).map((value) => ({ value, label: t(`manage.content.guestPeriod.${value}`) }));
const CAP_PERIODS = (['day', 'week', 'month'] as const).map((value) => ({ value, label: t(`manage.content.capPeriod.${value}`) }));
const MAX_PER_GUEST = 50; // convex/lib/manage.ts checkDeal

/**
 * "Pause bis morgen", offered right after the pause switch (the deal is off already, in one tap): our confirm sheet asks
 * whether it should come back by itself when the night is over. Swiping it away leaves the plain pause.
 */
export function offerPauseUntilMorning(title: string, onYes: () => void) {
  confirm({ title: t('manage.shell.pauseAskTitle', { title }), body: t('manage.shell.pauseAsk'), action: t('manage.shell.pauseUntilMorning'), destructive: false, onConfirm: onYes });
}

/** What a deal tip fills in: its day and times, the group size, and the template it stands for when it copies no deal (`from`). */
type FromTip = { deal: string; placeId: string; preset?: string; weekday: number; start: string; end: string; size: number };

/** Create (`id` unset; `from` = the deal to copy, `tonight` = the "Dienstags-Retter" preset, `tip` = what a deal tip fills in) and edit (`id`) in one form. */
export function ManageDeal({ org, id, from, tonight, tip }: { org: string; id?: string; from?: string; tonight?: boolean; tip?: FromTip }) {
  const router = useRouter();
  const places = usePlaces(org);
  const sourceId = id ?? from;
  const source = useQuery(api.manage.deal, sourceId ? { organizerId: org, dealId: sourceId } : 'skip');
  // While a delete runs the deal turns null: keep the skeleton instead of flashing "not found" during the pop.
  const [deleting, setDeleting] = useState(false);
  if (!places || (sourceId && !source)) {
    return (
      <PageState
        title={t(id ? 'manage.content.editDeal' : 'manage.content.newDeal')}
        loading={!places || source === undefined || deleting}
        back={t('manage.shell.tab.today')}
        onBack={() => router.replace(`/manage/${org}` as Href)}
      />
    );
  }
  // A deal is a Place's: an organizer without one gets the reason, not a form that can't be sent.
  if (!id && places.length === 0) {
    return (
      <Page title={t('manage.content.newDeal')}>
        <Message icon="calm-blob" title={t('manage.content.dealNoPlaceTitle')} body={t('manage.content.dealNoPlace')} action={{ label: t('manage.content.newEvent'), onPress: () => router.replace(`/manage/${org}/event/new` as Href) }} />
      </Page>
    );
  }
  // A brand's round (convex/campaigns.ts): its terms are the campaign's, so there is nothing to edit.
  if (id && source?.campaignId) return <CampaignDeal org={org} deal={source} onDeleting={setDeleting} />;
  // Mounted once the data has loaded, so the fields (MoneyField above all) can start from its values.
  return <DealForm key={`${sourceId}${tip?.deal ?? ''}`} org={org} places={places} source={source ?? undefined} edit={!!id} tonight={!!tonight} tip={id ? undefined : tip} onDeleting={setDeleting} />;
}

/**
 * A deal that came from a brand's campaign: what guests get, read-only, with the two things that are the venue's,
 * the pause switch and (once paused) removing it.
 */
function CampaignDeal({ org, deal, onDeleting }: { org: string; deal: DealData; onDeleting: (deleting: boolean) => void }) {
  const router = useRouter();
  const act = useRowAction();
  const deleteDeal = useMutation(api.manage.deleteDeal);
  const setDealStatus = useMutation(api.manage.setDealStatus).withOptimisticUpdate((store, { organizerId, dealId, status }) => {
    const cur = store.getQuery(api.manage.deal, { organizerId, dealId });
    if (cur) store.setQuery(api.manage.deal, { organizerId, dealId }, { ...cur, status });
  });
  const setStock = useMutation(api.campaigns.stock);
  const brand = deal.brand?.name ?? '';
  const there = deal.stock === 'there';
  const remove = async () => {
    onDeleting(true);
    if (await act(() => deleteDeal({ organizerId: org, dealId: deal._id }), t('manage.content.deleted'))) router.back();
    else onDeleting(false);
  };
  return (
    <Page title={deal.title}>
      <InfoCard icon="deal" title={t('campaign.join.fixedTitle', { brand })} body={t('campaign.join.fixed', { brand })} />
      <DealPreview title={deal.title} description={deal.description} tiers={deal.tiers} />
      <Section>
        <ListRow meta={t('campaign.join.sumNights')} title={nightsText(deal.validWeekdays, deal.validFromTime, deal.validToTime)} />
        {deal.validToDate != null ? <ListRow meta={t('campaign.join.sumUntil')} title={formatDate(deal.validToDate)} /> : null}
        {deal.cap ? <ListRow meta={t('campaign.join.sumRounds')} title={String(deal.cap.count)} /> : null}
      </Section>
      {/* The goods: the round runs only while they are at the venue. Arrived and gone are the venue's to say. */}
      <Section title={t('campaign.join.goodsTitle')} footer={there ? undefined : t(`campaign.join.${deal.stock === 'out' ? 'outHint' : 'openHint'}`)}>
        <ListRow icon="deal" title={t(`campaign.join.${deal.stock === 'out' ? 'stockOut' : there ? 'stockThere' : 'stockOpen'}`)} />
      </Section>
      {there ? null : <Button label={t('campaign.join.arrived')} onPress={() => void act(() => setStock({ organizerId: org, dealId: deal._id, there: true }), t('campaign.join.arrivedDone'))} />}
      {there ? (
        <Section>
          <SwitchRow
            label={t('manage.content.active')}
            value={deal.status === 'active'}
            onValueChange={(on) =>
              act(
                () => setDealStatus({ organizerId: org, dealId: deal._id, status: on ? 'active' : 'paused' }),
                (r) => t(`manage.shell.${r.status === 'active' ? 'dealOn' : 'dealOff'}`, { title: deal.title }),
              )
            }
          />
        </Section>
      ) : null}
      {there ? (
        <Danger
          label={t('campaign.join.gone')}
          onPress={() =>
            confirm({
              title: t('campaign.join.goneConfirm'),
              body: t('campaign.join.goneBody'),
              action: t('campaign.join.gone'),
              onConfirm: () => void act(() => setStock({ organizerId: org, dealId: deal._id, there: false }), t('campaign.join.goneDone')),
            })
          }
        />
      ) : null}
      {/* Comes with the pause: an active deal is paused first (the server refuses otherwise). */}
      {deal.status !== 'active' ? (
        <Appear>
          <Danger label={t('common.delete')} onPress={() => confirm({ title: t('manage.content.deleteConfirm'), action: t('common.delete'), onConfirm: remove })} />
        </Appear>
      ) : null}
    </Page>
  );
}

/** The templates as rows, each with its group size and what the group gets; the week's tip is the first for as long as it holds. */
function QuickStart({ org, placeId, now, picked, onPick }: { org: string; placeId: string | undefined; now: number; picked: string | undefined; onPick: (key: string) => void }) {
  const router = useRouter();
  const tip = useQuery(api.dealTip.current, placeId ? { placeId, now: queryClock(now) } : 'skip');
  return (
    <Section title={t('manage.content.presets')} footer={t('manage.content.presetsHint')}>
      {/* It opens this form anew, filled in: the same way the card on "Heute" goes. */}
      {tip ? <TipRow key="tip" tip={tip} onPress={() => router.replace(tipHref(org, tip))} /> : null}
      {PRESETS.map((x) => (
        <ListRow
          key={x.key}
          leading={<DealMark minGroupSize={x.sizes[0]} />}
          title={t(`manage.content.preset.${x.key}.title`)}
          subtitle={t(`manage.content.preset.${x.key}.perk1`)}
          accessory={null}
          trailing={picked === x.key ? <Icon name="checked" size="button" /> : undefined}
          onPress={() => onPick(x.key)}
        />
      ))}
    </Section>
  );
}

function DealForm({
  org,
  places,
  source,
  edit,
  tonight,
  tip,
  onDeleting,
}: {
  org: string;
  places: Places;
  source: DealData | undefined;
  edit: boolean;
  tonight: boolean;
  tip?: FromTip;
  onDeleting: (deleting: boolean) => void;
}) {
  const router = useRouter();
  const createDeal = useMutation(api.manage.createDeal);
  const updateDeal = useMutation(api.manage.updateDeal);
  const setDealStatus = useMutation(api.manage.setDealStatus);
  const deleteDeal = useMutation(api.manage.deleteDeal);
  const answerTip = useMutation(api.dealTip.answer);
  const { busy, error, run, fail } = useRun();
  const [now] = useState(() => Date.now());
  // "Deal für heute" is for this night: after midnight that is still yesterday's date and weekday.
  const today = nightDay(now);
  const existing = edit ? source : undefined;

  // A tip without a deal of their own to copy stands for a template.
  const begun = tip && !source ? PRESETS.find((x) => x.key === tip.preset) : undefined;
  const words = (field: string) => t(`manage.content.preset.${begun?.key}.${field}`);
  const [placeId, setPlaceId] = useState<string | undefined>(tip?.placeId ?? source?.placeId ?? (places.length === 1 ? places[0]._id : undefined));
  const [title, setTitle] = useState(tip ? t('manage.suggest.tip.name', { day: weekdayName(tip.weekday, 'long') }) : (source?.title ?? (tonight ? t('manage.content.tonightTitle') : '')));
  const [description, setDescription] = useState(source?.description ?? '');
  const [weekdays, setWeekdays] = useState(tip ? [tip.weekday] : source?.validWeekdays ?? (tonight ? [isoWeekday(today)] : []));
  // Times of day travel through DateTimeField as ms on today's date.
  const [fromTime, setFromTime] = useState(tip ? fromHHMM(tip.start, now) : source?.validFromTime ? fromHHMM(source.validFromTime, now) : undefined);
  const [toTime, setToTime] = useState(tip ? fromHHMM(tip.end, now) : source?.validToTime ? fromHHMM(source.validToTime, now) : undefined);
  const [fromDate, setFromDate] = useState(tip ? undefined : source?.validFromDate ?? (tonight ? startOfDay(today) : undefined));
  const [toDate, setToDate] = useState(tip ? undefined : source?.validToDate ?? (tonight ? endOfDay(today) : undefined));
  const [tiers, setTiers] = useState<Tier[]>(() =>
    source
      ? source.tiers.map((x, key) => ({ key, size: x.minGroupSize + (tip ? tip.size - Math.min(...source.tiers.map((y) => y.minGroupSize)) : 0), perk: x.perk, perkFree: x.perkAlcoholFree ?? '', condition: x.condition ?? '', price: x.price ?? undefined, regularPrice: x.regularPrice ?? undefined }))
      : begun
        ? begun.sizes.map((size, i) => ({ key: i, size: size + (tip?.size ?? 0) - begun.sizes[0], perk: words(`perk${i + 1}`), perkFree: begun.free ? words('perkFree') : '', condition: '', price: undefined, regularPrice: undefined }))
        : [{ key: 0, size: 4, perk: '', perkFree: '', condition: '', price: undefined, regularPrice: undefined }],
  );
  // undefined = not chosen by hand: the keyword guess shows until the venue taps an option.
  const [picked, setPicked] = useState<Alcohol | undefined>(source ? (source.ageMin === 16 || source.ageMin === 18 ? source.ageMin : 0) : begun?.alcohol);
  const [titleFree, setTitleFree] = useState(source?.titleAlcoholFree ?? (begun?.free ? words('titleFree') : ''));
  const [rules, setRules] = useState<Rule[]>(source?.rules ?? []);
  const [finePrint, setFinePrint] = useState(source?.finePrint ?? '');
  // Unset on the server = once a night, the same as the default here.
  const [perGuest, setPerGuest] = useState(source?.perGuest ?? { count: 1, period: 'day' as const });
  const [cap, setCap] = useState(source?.cap == null ? '' : String(source.cap.count));
  // The shared limit type allows 'ever'; a cap never has it (convex/manage.ts dealFields).
  const [capPeriod, setCapPeriod] = useState<'day' | 'week' | 'month'>(source?.cap?.period === 'ever' ? 'day' : (source?.cap?.period ?? 'day'));
  const [more, setMore] = useState(!!source);
  const [preset, setPreset] = useState<string>();
  const [publishAt, setPublishAt] = useState(existing?.publishAt ?? undefined);
  const waiting = !existing || existing.status === 'draft'; // not out yet: it can still wait for its moment
  // Empty perks only turn red after the first try to save; a group size used twice shows at once.
  const [tried, setTried] = useState(false);
  const dirty = useDirty(JSON.stringify([placeId, title, description, weekdays, fromTime, toTime, fromDate, toDate, tiers, picked, titleFree, rules, finePrint, perGuest, cap, capPeriod, publishAt]));
  const allowLeave = useLeaveGuard(dirty);
  const back = () => {
    allowLeave();
    router.back();
  };

  const formTitle = t(existing ? 'manage.content.editDeal' : tonight ? 'manage.content.tonight' : 'manage.content.newDeal');

  const alcohol = picked ?? guessAgeMin([title, description, ...tiers.map((x) => x.perk)].join(' '));
  // The step that is open in the editor sheet.
  const [openTier, setOpenTier] = useState<number>();
  const editing = tiers.find((x) => x.key === openTier);
  const setTier = (key: number, patch: Partial<Tier>) => setTiers((list) => list.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const problems = tierProblems(tiers);
  const sorted = [...tiers].sort(bySize);
  const inOrder = tiers.every((x, i) => x.key === sorted[i].key);
  const nextKey = Math.max(...tiers.map((x) => x.key)) + 1;
  const applyPreset = (key: string | undefined) => {
    const p = PRESETS.find((x) => x.key === key);
    setPreset(key);
    if (!p) return;
    const text = (field: string) => t(`manage.content.preset.${p.key}.${field}`);
    setTitle(text('title'));
    setWeekdays(p.weekdays ?? []);
    setPicked(p.alcohol);
    setTitleFree(p.free ? text('titleFree') : '');
    // New keys: the rows (and their MoneyFields) mount fresh.
    setTiers(p.sizes.map((size, i) => ({ key: nextKey + i, size, perk: text(`perk${i + 1}`), perkFree: p.free ? text('perkFree') : '', condition: '', price: undefined, regularPrice: undefined })));
  };
  // A private draft stays private with "Als Entwurf speichern"; everything else is saved as what it is.
  const canDraft = !existing || (existing.status === 'draft' && !existing.review);
  const rejected = existing?.review === 'rejected';
  const submit = (draft: boolean) => {
    if (!placeId) return fail(t('manage.error.noPlace'));
    if (!draft && publishAt !== undefined && toDate !== undefined && publishAt >= endOfDay(toDate)) return fail(t('manage.error.badPublishTime'));
    if (problems.some(Boolean)) {
      setTried(true);
      return fail(t('manage.content.tiersBad'));
    }
    if (alcohol === undefined) return fail(t('manage.content.alcoholMissing'));
    // The variant only exists for an alcohol deal; it needs a title and at least one perk (a perk without a title would be dropped).
    const variant = alcohol ? titleFree.trim() : '';
    if (alcohol && !variant !== tiers.every((x) => !x.perkFree.trim())) return fail(t('manage.error.badAlcohol-free'));
    const args = {
      organizerId: org,
      placeId,
      title,
      description: description.trim() || undefined,
      validWeekdays: weekdays,
      validFromTime: fromTime === undefined ? undefined : toHHMM(fromTime),
      validToTime: toTime === undefined ? undefined : toHHMM(toTime),
      validFromDate: fromDate,
      // The last day counts in full.
      validToDate: toDate === undefined ? undefined : endOfDay(toDate),
      perGuest,
      // Not a number → NaN → the server answers "bad limit", so the limit lives in one place.
      cap: cap.trim() ? { count: Number(cap), period: capPeriod } : undefined,
      rules,
      finePrint: finePrint.trim() || undefined,
      ageMin: alcohol || undefined,
      titleAlcoholFree: variant || undefined,
      tiers: sorted.map((x) => ({
        minGroupSize: x.size,
        perk: x.perk,
        ...(variant && x.perkFree.trim() && { perkAlcoholFree: x.perkFree }),
        ...(x.condition.trim() && { condition: x.condition }),
        ...(x.price !== undefined && { price: x.price }),
        ...(x.regularPrice !== undefined && { regularPrice: x.regularPrice }),
      })),
      draft: draft || undefined,
      publishAt: waiting && !draft ? publishAt : undefined,
    };
    run(
      async () => {
        if (!existing) return createDeal(args);
        const saved = await updateDeal({ ...args, dealId: existing._id });
        // A deal an admin hid is paused + rejected: for a trusted venue saving alone doesn't resubmit it, switching it on does.
        return saved.review === 'rejected' ? setDealStatus({ organizerId: org, dealId: existing._id, status: 'active' }) : saved;
      },
      // New or changed: the toast says what became of it, and back.
      (r) => {
        // The tip was taken, with the group size it ended up with: the next one starts there (convex/dealTip.ts).
        if (tip) void answerTip({ placeId, weekday: tip.weekday, deal: tip.deal, answer: 'taken', size: sorted[0].size, offered: tip.size }).catch(() => {});
        back();
        return savedText(outcomeOf(r), !!existing && existing.status !== 'draft' && !rejected, 'publishAt' in r ? r.publishAt : undefined);
      },
      // Something of the venue's went out: the hand waves in the toast.
      { hand: true },
    );
  };
  const remove = async () => {
    if (!existing) return;
    onDeleting(true);
    if (await run(() => deleteDeal({ organizerId: org, dealId: existing._id }), t('manage.content.deleted'))) back();
    else onDeleting(false);
  };

  const shown = sorted.map((x) => ({ minGroupSize: x.size, perk: x.perk.trim() || t('manage.content.perkPlaceholder'), price: x.price, regularPrice: x.regularPrice }));
  const freeTiers = sorted.filter((x) => x.perkFree.trim()).map((x) => ({ minGroupSize: x.size, perk: x.perkFree.trim() }));
  const sizes = (own: number) => [...new Set([...SIZES, own])].sort((a, b) => a - b).map((value) => ({ value, label: t('deal.tierShort', { count: value }) }));

  return (
    <FormScreen
      title={formTitle}
      submitLabel={t(rejected ? 'manage.content.resubmit' : canDraft && publishAt !== undefined ? 'manage.content.later.submit' : canDraft ? 'manage.content.publish' : 'common.save')}
      onSubmit={() => submit(false)}
      secondary={canDraft ? { label: t('manage.content.saveDraft'), onPress: () => submit(true) } : undefined}
      busy={busy}
      error={error}
      asideTitle={t('manage.content.previewDeal')}
      aside={
        <View style={{ gap: space.md }}>
          <DealPreview title={title.trim() || t('manage.content.previewTitle')} description={description.trim()} tiers={shown} />
          {alcohol && titleFree.trim() ? (
            <Appear style={{ gap: space.md }}>
              <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
                {t('manage.content.previewFree', { age: alcohol })}
              </ThemedText>
              <DealPreview title={titleFree.trim()} tiers={freeTiers} />
            </Appear>
          ) : null}
        </View>
      }>
      <ReviewNotice review={existing?.review} note={existing?.reviewNote} />
      {/* A new deal only, and there from the first frame: nothing below it moves. */}
      {existing ? null : (
        <InfoCard
          icon="group"
          title={t('manage.content.dealHowTitle')}
          body={t('manage.content.dealHow')}
          hint={t('manage.content.dealHowPreview')}
          action={{ label: t('manage.content.dealHowMore'), onPress: () => router.push(`/manage/${org}/guide` as Href) }}
        />
      )}
      {/* On and off is the switch on "Heute", where it saves at once: nothing inside this form saves by itself. */}
      {!source && !tonight && !tip ? <QuickStart org={org} placeId={placeId} now={now} picked={preset} onPick={applyPreset} /> : null}

      <Section title={t('manage.content.basics')}>
        <Field label={t('manage.content.title')} value={title} onChangeText={setTitle} placeholder={t('manage.content.dealPlaceholder')} maxLength={80} />
        <Field label={t('manage.content.description')} value={description} onChangeText={setDescription} multiline maxLength={500} />
      </Section>
      {places.length > 0 ? <PlaceChips places={places} value={placeId} onChange={setPlaceId} /> : null}

      {/* Each step is a row with its group size; a tap opens it in the dashboard's one editor sheet. */}
      <Section title={t('manage.content.tiers')}>
        {tiers.map((x, i) => {
          const problem = problems[i];
          const wrong = problem === 'duplicate' ? t('manage.content.tierDuplicate') : problem === 'price' ? t('manage.content.tierPriceBad') : tried && problem === 'perk' ? t('manage.content.perkMissing') : undefined;
          return (
            <ListRow
              key={x.key}
              leading={<DealMark minGroupSize={x.size} />}
              title={x.perk.trim() || t('manage.content.perk')}
              subtitle={wrong ?? ([x.condition.trim(), alcohol && titleFree.trim() ? x.perkFree.trim() : ''].filter(Boolean).join(' · ') || undefined)}
              badge={wrong ? { label: t('manage.content.tierFix'), tone: 'default' } : undefined}
              onPress={() => setOpenTier(x.key)}
            />
          );
        })}
        {tiers.length < MAX_TIERS ? (
          <AddRow
            label={t('manage.content.addTier')}
            // The next bigger group: two more than the biggest so far. It opens at once: a step without a perk is no step.
            onPress={() => {
              setTiers((list) => [...list, { key: nextKey, size: Math.min(50, Math.max(...list.map((y) => y.size)) + 2), perk: '', perkFree: '', condition: '', price: undefined, regularPrice: undefined }]);
              setOpenTier(nextKey);
            }}
          />
        ) : null}
      </Section>
      {/* Comes and goes with the order of the steps above. */}
      {inOrder ? null : (
        <Appear>
          <Button variant="tonal" icon="filter" label={t('manage.content.sortTiers')} onPress={() => setTiers(sorted)} />
        </Appear>
      )}
      {editing ? (
        // Changes land in the form's draft as they are typed: nothing is saved until the form is.
        <RouteSheet onClose={() => setOpenTier(undefined)}>
          <Sheet
            title={editing.perk.trim() || t('manage.content.perk')}
            actions={
              <>
                <Button label={t('common.done')} onPress={() => setOpenTier(undefined)} />
                {tiers.length > 1 ? (
                  <Button
                    variant="plain"
                    tone="destructive"
                    icon="trash"
                    label={t('manage.content.removeTier')}
                    onPress={() => {
                      setTiers((list) => list.filter((y) => y.key !== editing.key));
                      setOpenTier(undefined);
                    }}
                  />
                ) : null}
              </>
            }>
            <Section title={t('manage.content.groupSize')}>
              <ChoiceChips single options={sizes(editing.size)} value={[editing.size]} onChange={([size]) => setTier(editing.key, { size })} />
            </Section>
            <Section>
              <Field label={t('manage.content.perk')} value={editing.perk} onChangeText={(perk) => setTier(editing.key, { perk })} placeholder={t('manage.content.perkPlaceholder')} maxLength={120} />
              {existing ? null : (
                <View>
                  <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
                    {t('manage.content.perkExamples')}
                  </ThemedText>
                  <PickOne options={PERK_CHIPS} value={PERK_CHIPS.find((c) => c.value === editing.perk)?.value} onChange={(perk) => setTier(editing.key, { perk: perk ?? '' })} />
                </View>
              )}
              <Field
                label={t('manage.content.condition')}
                value={editing.condition}
                onChangeText={(condition) => setTier(editing.key, { condition })}
                placeholder={t('manage.content.conditionPlaceholder')}
                hint={t('manage.content.conditionHint')}
                maxLength={80}
              />
              {alcohol ? <Field label={t('manage.content.perkFree')} value={editing.perkFree} onChangeText={(perkFree) => setTier(editing.key, { perkFree })} placeholder={t('manage.content.perkFreePlaceholder')} maxLength={120} /> : null}
              {more ? <MoneyField label={t('manage.content.tierPrice')} cents={editing.price} onChange={(price) => setTier(editing.key, { price })} /> : null}
              {more ? <MoneyField label={t('manage.content.tierRegular')} cents={editing.regularPrice} onChange={(regularPrice) => setTier(editing.key, { regularPrice })} /> : null}
            </Section>
          </Sheet>
        </RouteSheet>
      ) : null}

      <Section title={t('manage.content.alcoholQuestion')} footer={t('manage.content.alcoholHint')}>
        <ChoiceChips single options={ALCOHOL} value={alcohol === undefined ? [] : [alcohol]} onChange={([next]) => setPicked(next)} />
      </Section>
      {alcohol ? (
        <Appear>
          <Section title={t('manage.content.alcoholFree')} footer={t('manage.content.alcoholFreeHint')}>
            <Field
              label={t('manage.content.titleFree')}
              value={titleFree}
              onChangeText={setTitleFree}
              placeholder={t('manage.content.titleFreePlaceholder')}
              maxLength={80}
            />
          </Section>
          {/* One tap for a Place that has not thought of it: a title and a perk on the smallest step, both to rewrite. */}
          {titleFree.trim() ? null : (
            <Button
              variant="tonal"
              icon="alcoholFree"
              label={t('manage.content.alcoholFreeSuggest')}
              style={{ alignSelf: 'flex-start', marginTop: space.md }}
              onPress={() => {
                // "Nur heute ohne Alkohol" would read as a rule of its own.
                setTitleFree(title.trim() && title !== t('manage.content.tonightTitle') ? t('manage.content.alcoholFreeTitle', { title: title.trim() }).slice(0, 80) : t('manage.content.preset.shots.titleFree'));
                if (tiers.every((x) => !x.perkFree.trim())) setTier(sorted[0].key, { perkFree: t('manage.content.alcoholFreePerk') });
              }}
            />
          )}
        </Appear>
      ) : null}

      <Section title={t('manage.content.weekdays')} footer={t('manage.content.weekdaysHint')}>
        <ChoiceChips options={WEEKDAYS} value={weekdays} onChange={setWeekdays} />
      </Section>
      <Section>
        <SwitchRow
          label={t('manage.content.timed')}
          value={fromTime !== undefined || toTime !== undefined}
          onValueChange={(on) => {
            setFromTime(on ? fromHHMM('18:00', now) : undefined);
            setToTime(on ? fromHHMM('22:00', now) : undefined);
          }}
        />
        {fromTime !== undefined || toTime !== undefined ? <DateTimeField label={t('manage.content.fromTime')} mode="time" value={fromTime} onChange={setFromTime} /> : null}
        {fromTime !== undefined || toTime !== undefined ? <DateTimeField label={t('manage.content.toTime')} mode="time" value={toTime} onChange={setToTime} /> : null}
        <SwitchRow
          label={t('manage.content.dated')}
          value={fromDate !== undefined || toDate !== undefined}
          onValueChange={(on) => {
            setFromDate(on ? startOfDay(now) : undefined);
            setToDate(on ? startOfDay(now) : undefined);
          }}
        />
        {fromDate !== undefined || toDate !== undefined ? <DateTimeField label={t('manage.content.fromDate')} mode="date" value={fromDate} onChange={setFromDate} /> : null}
        {fromDate !== undefined || toDate !== undefined ? <DateTimeField label={t('manage.content.toDate')} mode="date" value={toDate} onChange={setToDate} /> : null}
      </Section>

      {more ? (
        <Appear>
          <View style={{ gap: space.md }}>
            <Section title={t('manage.content.howOften')} footer={t('manage.content.perGuestHint')}>
              <ListRow
                title={t('manage.content.perGuest')}
                trailing={
                  <Stepper
                    value={perGuest.count}
                    max={MAX_PER_GUEST}
                    onChange={(count) => setPerGuest((g) => ({ ...g, count }))}
                    text={t('manage.content.times', { count: perGuest.count })}
                    label={t('manage.content.perGuest')}
                    fewer={t('manage.content.fewerTimes')}
                    more={t('manage.content.moreTimes')}
                  />
                }
              />
              <ChoiceChips single options={GUEST_PERIODS} value={[perGuest.period]} onChange={([period]) => setPerGuest((g) => ({ ...g, period }))} />
              <Field label={t('manage.content.cap')} value={cap} onChangeText={setCap} hint={t('manage.content.capHint')} keyboardType="number-pad" maxLength={5} />
              {cap.trim() ? <ChoiceChips single options={CAP_PERIODS} value={[capPeriod]} onChange={([period]) => setCapPeriod(period)} /> : null}
            </Section>
            <Section title={t('manage.content.rules')}>
              {RULES.map((rule) => (
                <SwitchRow
                  key={rule}
                  label={t(`manage.content.dealRule.${rule}`)}
                  value={rules.includes(rule)}
                  onValueChange={(on) => setRules((list) => (on ? [...list, rule] : list.filter((x) => x !== rule)))}
                />
              ))}
              <Field label={t('manage.content.finePrint')} value={finePrint} onChangeText={setFinePrint} hint={t('manage.content.finePrintHint')} multiline maxLength={300} />
            </Section>
          </View>
        </Appear>
      ) : (
        <Button variant="tonal" label={t('manage.content.more')} onPress={() => setMore(true)} />
      )}

      {/* "Deal für heute" is for now. */}
      {waiting && !tonight ? <PublishLater value={publishAt} onChange={setPublishAt} now={now} before={toDate === undefined ? undefined : endOfDay(toDate)} /> : null}
      {existing ? (
        <Section>
          <ListRow icon="copy" title={t('manage.content.duplicate')} href={`/manage/${org}/deal/new?from=${existing._id}` as Href} />
        </Section>
      ) : null}
      {/* Destructive, so apart from the rest. An active deal is paused first (the server refuses otherwise). */}
      {existing && existing.status !== 'active' ? (
        <Danger label={t('common.delete')} onPress={() => confirm({ title: t('manage.content.deleteConfirm'), action: t('common.delete'), onConfirm: remove })} />
      ) : null}
    </FormScreen>
  );
}
